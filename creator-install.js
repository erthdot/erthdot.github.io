(() => {
  const button=document.getElementById('installCreatorApp'), help=document.getElementById('creatorInstallHelp');
  if(!button||!help)return;
  if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){button.hidden=true;return;}
  let install=null;
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;});
  window.addEventListener('appinstalled',()=>{button.hidden=true;help.hidden=true;install=null;});
  button.addEventListener('click',async()=>{if(install){const prompt=install;install=null;try{await prompt.prompt();await prompt.userChoice;return;}catch{}}help.hidden=false;help.textContent='Chrome or Edge: open the browser menu and choose Install app / Install this site as an app. On iPhone: Safari > Share > Add to Home Screen. The dashboard connects live; an internet connection is required.';});
})();
