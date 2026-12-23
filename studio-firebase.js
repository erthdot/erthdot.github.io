import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
const {hostname,port,protocol}=location;
export const localDemo=hostname==='127.0.0.1'&&port==='8088';
const liveHosts=new Set(['erthdot.com','www.erthdot.com']);
if (!localDemo && (protocol!=='https:'||!liveHosts.has(hostname))) throw Error('Use the official Erthdot website.');
const config=localDemo?{apiKey:'demo-key',authDomain:'demo-erthdot-staging.firebaseapp.com',projectId:'demo-erthdot-staging'}:{
    apiKey:            "AIzaSyCyuxzP6OcMNi7MW9cua9ZspvJzAcW-Pjc",
    authDomain:        "erthdot26-website.firebaseapp.com",
    projectId:         "erthdot26-website",
    storageBucket:     "erthdot26-website.firebasestorage.app",
    messagingSenderId: "597989992823",
    appId:             "1:597989992823:web:2f5704da8f7e52c0715972"
  };
export const app=initializeApp(config);
export const db=getFirestore(app);
if(localDemo)connectFirestoreEmulator(db,'127.0.0.1',8491);
