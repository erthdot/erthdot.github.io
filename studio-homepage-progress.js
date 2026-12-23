(() => {
  'use strict';
  const COLLECTION = 'homepageProgress';
  const STATUS = Object.freeze({active:'In progress', review:'In review', complete:'Completed'});
  const MAX_VISIBLE = 12;
  function cardData(title, status, progress) {
    title = typeof title === 'string' ? title.trim() : '';
    if (!title || title.length > 80 || /[\r\n]/.test(title) ||
        !Object.hasOwn(STATUS, status) || !Number.isInteger(progress) ||
        progress < 0 || progress > 100 || (status === 'complete') !== (progress === 100)) return null;
    return { title, status, progress };
  }
  function cardView(data) {
    const card = document.createElement('article');
    card.className = 'hp-card';
    const heading = document.createElement('h3');
    heading.textContent = data.title;
    const label = document.createElement('p');
    label.textContent = STATUS[data.status] + ' · ' + data.progress + '%';
    const bar = document.createElement('progress');
    bar.max = 100;
    bar.value = data.progress;
    bar.setAttribute('aria-label', 'Progress: ' + data.title);
    card.append(heading, label, bar);
    return card;
  }
  const byId = id => document.getElementById(id);
  function readCards(db, api, max) {
    return api.getDocsFromServer(api.query(api.collection(db, COLLECTION),
      api.orderBy('updatedAt', 'desc'), api.limit(max)));
  }
  function snapshotCards(snapshot) {
    return snapshot.docs.flatMap(doc => {
      const p = doc.data(), safe = cardData(p.title, p.status, p.progress);
      return safe ? [{id:doc.id, ...safe}] : [];
    });
  }
  async function showPublic(db, api) {
    const list = byId('hp-public-list'), message = byId('hp-public-status');
    try {
      const cards = snapshotCards(await readCards(db, api, MAX_VISIBLE));
      list.replaceChildren(...cards.map(cardView));
      message.textContent = cards.length ? '' : 'No public project updates right now.';
    } catch {
      message.textContent = 'Project updates are temporarily unavailable.';
    }
  }
  let state = null;
  function open(db, api) {
    if (!db || !api || !byId('hp-editor')) return;
    if (state) { if (!state.busy) state.load(); return; }
    const form = byId('hp-editor'), title = byId('hp-title'), status = byId('hp-status'),
      progress = byId('hp-progress'), preview = byId('hp-preview'), msg = byId('hp-message'),
      list = byId('hp-owner-list'), save = byId('hp-publish'), reset = byId('hp-new'),
      refresh = byId('hp-refresh'), approved = byId('hp-approved'), listStatus = byId('hp-list-status');
    let id = null, privateProjectId=null, reviewed = null, working = false;
    const input = () => cardData(title.value, status.value,
      progress.value === '' ? NaN : Number(progress.value));
    const clearReview = () => { reviewed = null; approved.checked = false; approved.disabled = true;
      preview.replaceChildren(); save.disabled = true; };
    const notify = text => { msg.textContent = text; };
    function setBusy(value) {
      working = value;
      for (const node of [title,status,progress,reset,refresh,byId('hp-preview-button')]) node.disabled = value;
      approved.disabled = value || !reviewed;
      save.disabled = value || !reviewed || !approved.checked;
      for (const node of list.querySelectorAll('button')) node.disabled = value;
    }
    function resetForm(focus) {
      id = null; privateProjectId=null; form.reset(); clearReview(); save.textContent = 'Publish to homepage';
      if (focus) title.focus();
    }
    const button = (label, handler) => {
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'btn-sm btn-outline'; el.textContent = label;
      el.addEventListener('click', handler); return el;
    };
    let newestLoad = 0;
    async function load() {
      const generation = ++newestLoad;
      try {
        const cards = snapshotCards(await readCards(db, api, 50));
        if (generation !== newestLoad) return;
        list.replaceChildren();
        for (const p of cards) {
          const item = cardView(p);
          const row = document.createElement('div'); row.className = 'hp-actions';
          row.append(button('Edit', () => {
            if (working) return;
            id = p.id; privateProjectId=null; title.value = p.title; status.value = p.status; progress.value = p.progress;
            clearReview(); save.textContent = 'Publish update';
            notify('Editing the public card. Your changes are not public until you publish them.'); title.focus();
          }), button('Unpublish', async () => {
            if (working || !window.confirm('Remove this card from the homepage? Private client access is unchanged.')) return;
            setBusy(true);
            try {
              await api.deleteDoc(api.doc(db,COLLECTION,p.id));
              if (id === p.id) resetForm(false);
              notify('Removed from the homepage.');
              await load();
            } catch { notify('Could not unpublish. Try again.'); }
            finally { setBusy(false); }
          }));
          item.append(row); list.append(item);
        }
        listStatus.textContent = cards.length ? (cards.length === 50 ? 'Showing the 50 most recently published cards.' : '') : 'No public cards published yet.';
        for (const node of list.querySelectorAll('button')) node.disabled = working;
      } catch {
        if (generation === newestLoad) listStatus.textContent = 'Could not refresh published cards. Try Refresh.';
      }
    }
    form.addEventListener('input', e => {
      if (e.target === approved) { save.disabled = working || !reviewed || !approved.checked; return; }
      clearReview();
    });
    byId('hp-preview-button').addEventListener('click', () => {
      clearReview();
      if (!form.reportValidity()) return;
      reviewed = input();
      if (!reviewed) { notify('Use 0–99% for in-progress or review, and 100% for completed.'); return; }
      preview.append(cardView(reviewed)); approved.disabled = false;
      notify('Review the exact public card, then confirm below.');
    });
    form.addEventListener('submit', async e => {
      e.preventDefault(); if (working || !reviewed || !approved.checked) return;
      const values = input();
      if (!values || JSON.stringify(values) !== JSON.stringify(reviewed)) { clearReview(); return; }
      setBusy(true);
      try {
        const target = id ? api.doc(db,COLLECTION,id) : api.doc(api.collection(db,COLLECTION));
        const privateRef=privateProjectId?api.doc(db,"previews",privateProjectId):null;
        // Do not read, clone, or link a private project document to a public card.
        await api.runTransaction(db, async tx => {
          if (id && !(await tx.get(target)).exists()) throw new Error('removed');
          if(privateRef){const pr=await tx.get(privateRef);if(!pr.exists()||pr.data().archived===true)throw Error('Project unavailable');}
          tx.set(target,{...values, updatedAt:api.serverTimestamp()});
          if(privateRef)tx.update(privateRef,{homepageCardId:target.id});
        });
        resetForm(false); notify('Published to the homepage. Private client previews are unchanged.');
        await load();
      } catch { notify('Could not publish. Refresh before retrying.'); }
      finally { setBusy(false); }
    });
    reset.addEventListener('click', () => { resetForm(true); notify(''); });
    refresh.addEventListener('click', load);
    resetForm(false);
    async function fromProject(projectId){
      if(working)return;resetForm(false);try {
        const pr=await api.getDocFromServer(api.doc(db,'previews',projectId));
        if(!pr.exists()||pr.data().archived===true){notify('Project is unavailable.');return;}
        const p=pr.data();privateProjectId=projectId;
        // Public title must be typed intentionally, never copied from client/private title.
        progress.value=Math.max(0,Math.min(100,Math.trunc(Number(p.progress)||0)));
        status.value=Number(progress.value)===100?'complete':p.status==='review'?'review':'active';
        if(typeof p.homepageCardId==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(p.homepageCardId)){
          const card=await api.getDocFromServer(api.doc(db,COLLECTION,p.homepageCardId));
          if(card.exists()){id=card.id;title.value=card.data().title;save.textContent='Publish update';}
        }
        notify('Create or update this project’s public card. Enter a generic public title, preview and approve. Client access is independent.');title.focus();
      }catch{resetForm(false);notify('Could not open this project. Try again.');}
    }
    state = {load,fromProject,get busy() {return working;}};
    load();
  }
  if (typeof module === 'object' && module.exports) module.exports = {cardData, snapshotCards};
  else window.homepageProgress = {open, showPublic, async startFromProject(db,api,id){open(db,api);await state?.fromProject(id);}};
})();
