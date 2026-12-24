// Auth modal, login/register, cloud load/save.
  function openAuthModal() { document.getElementById('authModal').classList.add('show'); if (typeof ensureFirebase === 'function') ensureFirebase(); }
  function closeAuthModal() { document.getElementById('authModal').classList.remove('show'); }
  function switchAuthView(boxId) {
    ['loginBox', 'registerBox', 'resetBox'].forEach(id => document.getElementById(id).classList.add('hidden'));
    document.getElementById(boxId).classList.remove('hidden');
  }

  function updateHeaderNicknameUI() {
    const el = document.getElementById('currentUserNickname');
    const openBtn = document.getElementById('openAuthBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    if (!currentUser) {
      el.textContent = '👤 本地體驗模式';
      openBtn.classList.remove('hidden');
      logoutBtn.classList.add('hidden');
      return;
    }
    openBtn.classList.add('hidden');
    logoutBtn.classList.remove('hidden');
    if (currentUser.isAnonymous) {
      el.textContent = '👤 訪客雲端模式';
      return;
    }
    const fallbackName = userProfile.nickname || userProfile.customId || (currentUser.email ? currentUser.email.split('@')[0] : '聽眾');
    el.textContent = `👤 ${fallbackName}`;
  }

  function loadLocalData() {
    const localStations = JSON.parse(localStorage.getItem('roy_stations'));
    stations = (localStations && localStations.length > 0) ? localStations : [...PRESET_STATIONS];
    favorites = JSON.parse(localStorage.getItem('roy_favs')) || [];
    playHistory = JSON.parse(localStorage.getItem('roy_history')) || [];
    renderAllLists();
  }

    function setAuthButtonsLoading(isLoading) {
    document.querySelectorAll('#authModal button').forEach(btn => {
      if (!btn.textContent.includes('關閉') && !btn.textContent.includes('返回')) {
        btn.disabled = isLoading;
        btn.style.opacity = isLoading ? '0.6' : '1';
      }
    });
  }

  async function login() {
    if (!initFirebaseSafe() && !(await ensureFirebase())) return showToast('雲端系統載入失敗，請檢查網路後再試！');
    const rawAccount = document.getElementById('loginAccount').value.trim();
    const pass = document.getElementById('loginPass').value;
    if (!rawAccount || !pass) return showToast('請輸入專屬 ID 或 Email 與密碼');
    setAuthButtonsLoading(true);
    try {
      let targetEmail = rawAccount.toLowerCase();
      if (!targetEmail.includes('@')) {
        const idSnap = await db.collection('user_ids').doc(targetEmail).get();
        targetEmail = (idSnap.exists && idSnap.data().email) ? idSnap.data().email : `${targetEmail}@royradio.local`;
      }
      await auth.signInWithEmailAndPassword(targetEmail, pass);
    } catch (err) {
      showToast('登入失敗：請確認帳號/Email 與密碼是否正確。\n(' + err.message + ')');
    } finally {
      setAuthButtonsLoading(false);
    }
  }

  async function quickDemoLogin() {
    if (!initFirebaseSafe() && !(await ensureFirebase())) return showToast('雲端系統載入失敗，請檢查網路後再試！');
    setAuthButtonsLoading(true);
    try {
      await auth.signInAnonymously();
    } catch (err) {
      showToast('雲端試用啟動失敗：\n' + err.message);
    } finally {
      setAuthButtonsLoading(false);
    }
  }

  async function register() {
    if (!initFirebaseSafe() && !(await ensureFirebase())) return showToast('雲端系統載入失敗，請檢查網路後再試！');
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const customId = document.getElementById('regCustomId').value.trim().toLowerCase();
    const rawNickname = document.getElementById('regNickname').value.trim();
    const pass = document.getElementById('regPass').value;

    if (!email || !email.includes('@')) return showToast('請輸入有效的電子郵件 (Email)！');
    if (!/^[a-z0-9_]{3,20}$/.test(customId)) return showToast('專屬 ID 格式錯誤！請輸入 3～20 碼英文字母、數字或底線 (_)。');
    if (pass.length < 6) return showToast('安全密碼至少需 6 碼！');

    const nickname = rawNickname || customId;
    setAuthButtonsLoading(true);
    try {
      const idRef = db.collection('user_ids').doc(customId);
      if ((await idRef.get()).exists) return showToast(`⚠️ 專屬 ID「${customId}」已被註冊，請更換！`);

      const userCred = await auth.createUserWithEmailAndPassword(email, pass);
      const uid = userCred.user.uid;
      await idRef.set({ uid, email, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
      userProfile = { customId, nickname, email };

      await db.collection('users').doc(uid).set({
        email, customId, nickname,
        stations: stations.length ? stations : [...PRESET_STATIONS],
        favorites, playHistory,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      updateHeaderNicknameUI();
      showToast(`🎉 註冊成功！已綁定 Email 與專屬 ID「${customId}」。`);
    } catch (err) {
      showToast('註冊失敗：' + err.message);
    } finally {
      setAuthButtonsLoading(false);
    }
  }

  async function resetPassword() {
    if (!initFirebaseSafe() && !(await ensureFirebase())) return showToast('雲端系統載入失敗，請檢查網路後再試！');
    const rawAccount = document.getElementById('resetEmail').value.trim();
    if (!rawAccount || !rawAccount.includes('@')) return showToast('請輸入完整的電子郵件 (Email)！');
    setAuthButtonsLoading(true);
    try {
      await auth.sendPasswordResetEmail(rawAccount);
      showToast('密碼重設信已寄出至您的信箱！');
      switchAuthView('loginBox');
    } catch (err) {
      showToast('寄送重設信失敗：' + err.message);
    } finally {
      setAuthButtonsLoading(false);
    }
  }

  async function reauthenticateUser(currentPass) {
    if (!currentPass) throw new Error('請先在上方輸入「目前密碼」以驗證身分！');
    const credential = firebase.auth.EmailAuthProvider.credential(currentUser.email, currentPass);
    await currentUser.reauthenticateWithCredential(credential);
  }

  async function updateNickname() {
    if (!currentUser || currentUser.isAnonymous) return showToast('訪客帳號無法修改個人資料，請先註冊正式帳號！');
    const newNick = document.getElementById('profileNicknameInput').value.trim();
    if (!newNick) return showToast('請輸入要設定的暱稱！');
    try {
      await db.collection('users').doc(currentUser.uid).set({ nickname: newNick, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      userProfile.nickname = newNick;
      updateHeaderNicknameUI();
      showToast(`✅ 顯示暱稱已更新為「${newNick}」！`);
    } catch (err) { showToast('更新暱稱失敗：' + err.message); }
  }

  async function updateCustomId() {
    if (!currentUser || currentUser.isAnonymous) return showToast('訪客帳號無法設定專屬 ID！');
    const newId = document.getElementById('profileCustomIdInput').value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(newId)) return showToast('專屬 ID 格式錯誤！請輸入 3～20 碼英文字母、數字或底線。');
    if (newId === userProfile.customId) return showToast('新 ID 與目前相同。');
    try {
      const newIdRef = db.collection('user_ids').doc(newId);
      const idSnap = await newIdRef.get();
      if (idSnap.exists && idSnap.data().uid !== currentUser.uid) return showToast('⚠️ 此專屬 ID 已被使用！');
      await newIdRef.set({ uid: currentUser.uid, email: currentUser.email, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
      if (userProfile.customId) await db.collection('user_ids').doc(userProfile.customId).delete().catch(() => {});
      await db.collection('users').doc(currentUser.uid).set({ customId: newId, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      userProfile.customId = newId;
      updateHeaderNicknameUI();
      showToast(`🎉 專屬 ID 已更新為「${newId}」！`);
    } catch (err) { showToast('更新專屬 ID 失敗：' + err.message); }
  }

  async function updateAccountEmail() {
    if (!currentUser || currentUser.isAnonymous) return showToast('訪客帳號無法修改 Email！');
    const currentPass = document.getElementById('currentVerifyPass').value;
    const newEmail = document.getElementById('profileEmailInput').value.trim().toLowerCase();
    if (!newEmail || !newEmail.includes('@')) return showToast('請輸入有效的電子郵件格式！');
    try {
      await reauthenticateUser(currentPass);
      await currentUser.updateEmail(newEmail);
      await db.collection('users').doc(currentUser.uid).set({ email: newEmail, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      if (userProfile.customId) await db.collection('user_ids').doc(userProfile.customId).set({ uid: currentUser.uid, email: newEmail, updatedAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      userProfile.email = newEmail;
      document.getElementById('currentVerifyPass').value = '';
      showToast(`✅ 電子郵件已更新為「${newEmail}」！`);
    } catch (err) { showToast('更新 Email 失敗：\n' + err.message); }
  }

  async function updatePassword() {
    if (!currentUser || currentUser.isAnonymous) return showToast('訪客帳號無法修改密碼！');
    const currentPass = document.getElementById('currentVerifyPass').value;
    const newPass = document.getElementById('newAccountPass').value;
    if (newPass.length < 6) return showToast('新密碼至少需 6 碼！');
    try {
      await reauthenticateUser(currentPass);
      await currentUser.updatePassword(newPass);
      document.getElementById('currentVerifyPass').value = '';
      document.getElementById('newAccountPass').value = '';
      showToast('✅ 密碼已成功更新！');
    } catch (err) { showToast('更新密碼失敗：\n' + err.message); }
  }

  function logout() { if (auth) auth.signOut(); }
  async function loadUserDataFromCloud(uid) {
    try {
      const docSnap = await db.collection('users').doc(uid).get();
      if (docSnap.exists) {
        const data = docSnap.data();
        const cloudStations = data.stations || [];
        const merged = [...cloudStations];
        stations.forEach(ls => { if (!merged.some(cs => cs.url === ls.url)) merged.push(ls); });
        stations = merged.length ? merged : [...PRESET_STATIONS];
        favorites = Array.from(new Set([...(data.favorites || []), ...favorites]));
        playHistory = data.playHistory || playHistory;

        userProfile.customId = data.customId || '';
        userProfile.nickname = data.nickname || data.customId || '';
        userProfile.email = data.email || currentUser.email || '';

        if (!currentUser.isAnonymous) {
          const nickIn = document.getElementById('profileNicknameInput');
          const idIn = document.getElementById('profileCustomIdInput');
          const mailIn = document.getElementById('profileEmailInput');
          if (nickIn) nickIn.value = userProfile.nickname;
          if (idIn) idIn.value = userProfile.customId;
          if (mailIn) mailIn.value = userProfile.email.endsWith('@royradio.local') ? '' : userProfile.email;
        }
        updateHeaderNicknameUI();
        await saveData();
      } else {
        await saveData();
      }
      renderAllLists();
    } catch (err) {
      console.error('讀取雲端資料失敗:', err);
    }
  }

  let saveDebounceTimer = null;
  async function saveData() {
    localStorage.setItem('roy_stations', JSON.stringify(stations));
    localStorage.setItem('roy_favs', JSON.stringify(favorites));
    localStorage.setItem('roy_history', JSON.stringify(playHistory));
    if (currentUser && db) {
      clearTimeout(saveDebounceTimer);
      saveDebounceTimer = setTimeout(async () => {
        try {
          await db.collection('users').doc(currentUser.uid).set({
            stations, favorites, playHistory,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true });
        } catch (err) { console.error('雲端同步失敗:', err); }
      }, 1500);
    }
  }

