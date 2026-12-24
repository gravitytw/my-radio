// Firebase config (unchanged from original) + init.
  const firebaseConfig = {
    apiKey: "AIzaSyBfrd-K31m36eQIHx3s_f5mN5LtWpSf-bA",
    authDomain: "roy-radio." + "firebaseapp" + ".com",
    projectId: "roy-radio",
    storageBucket: "roy-radio" + ".firebasestorage.app",
    messagingSenderId: "15329601327",
    appId: "1:15329601327:web:d3036a3c5d8b6091e823da",
    measurementId: "G-2N69W5VK65"
  };


  let auth = null;
  let db = null;
  function initFirebaseSafe() {
    if (!window.firebase || typeof firebase.auth !== 'function' || typeof firebase.firestore !== 'function') {
      return false;
    }
    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      if (!auth) {
        auth = firebase.auth();
        db = firebase.firestore();
        auth.onAuthStateChanged(async (user) => {
          // Remember cloud users so loader.js restores their session on the
          // next visit; local-only users never download Firebase.
          try { localStorage.setItem('roy_cloud_user', user ? '1' : '0'); } catch (e) {}
          if (user) {
            currentUser = user;
            closeAuthModal();
            updateHeaderNicknameUI();
            await loadUserDataFromCloud(user.uid);
          } else {
            currentUser = null;
            userProfile = { customId: '', nickname: '', email: '' };
            updateHeaderNicknameUI();
            loadLocalData();
          }
        });
      }
      return true;
    } catch (err) {
      console.error('Firebase 初始化失敗:', err);
      return false;
    }
  }
  initFirebaseSafe();
