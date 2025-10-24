// init-firebase.js
(function () {
  const firebaseConfig = {
    apiKey: "AIzaSyCun-sPsiEJMphATcHHZ_QFU4y_ZcGThYk",
    authDomain: "wendysunifi.firebaseapp.com",
    projectId: "wendysunifi",
    storageBucket: "wendysunifi.firebasestorage.app",
    messagingSenderId: "507383157033",
    appId: "1:507383157033:web:24fdab81903e3c5cac6738",
    measurementId: "G-K6FJVWCEYK"
  };


  // Asegura que las librerías ya cargaron
  if (!window.firebase || !firebase.initializeApp) {
    console.error('[init-firebase] Librerías de Firebase no cargaron aún');
    return;
  }

  if (!window.firebaseApp) {
    window.firebaseApp = firebase.initializeApp(firebaseConfig);
    window.db = firebase.firestore();
    console.log('[Firebase] Inicializado:', window.firebaseApp.name);
  }
})();
