// External libs loader (HLS.js + Firebase compat), loaded on demand only.
// First paint no longer downloads either library: HLS.js loads when an HLS
// station is played, Firebase when the user opens cloud login (or right away
// for returning cloud users, flagged in localStorage by firebase.js).
    (function() {
      var scriptPromises = {};
      function loadScript(src) {
        if (!scriptPromises[src]) {
          scriptPromises[src] = new Promise(function(resolve, reject) {
            var sc = document.createElement('script');
            sc.src = src;
            sc.onload = function() { resolve(true); };
            sc.onerror = function() { delete scriptPromises[src]; reject(new Error('load failed: ' + src)); };
            document.head.appendChild(sc);
          });
        }
        return scriptPromises[src];
      }

      var hlsPromise = null;
      window.ensureHls = function() {
        if (typeof Hls !== 'undefined') return Promise.resolve(true);
        if (!hlsPromise) {
          hlsPromise = loadScript("https://" + "cdn.jsdelivr" + ".net/npm/hls.js@1.5.15/dist/hls.min.js")
            .then(function() { return typeof Hls !== 'undefined'; })
            .catch(function() { hlsPromise = null; return false; });
        }
        return hlsPromise;
      };

      var firebasePromise = null;
      window.ensureFirebase = function() {
        if (window.firebase && typeof firebase.auth === 'function') {
          if (typeof initFirebaseSafe === 'function') initFirebaseSafe();
          return Promise.resolve(true);
        }
        if (!firebasePromise) {
          var fbHost = "https://" + "www.gstatic" + ".com/firebasejs/10.12.2/";
          firebasePromise = loadScript(fbHost + "firebase-app-compat.js")
            .then(function() { return loadScript(fbHost + "firebase-auth-compat.js"); })
            .then(function() { return loadScript(fbHost + "firebase-firestore-compat.js"); })
            .then(function() {
              // firebase.js (which defines initFirebaseSafe) sits at the end of
              // <body>; if it has not run yet, init once the DOM is ready.
              if (typeof initFirebaseSafe === 'function') return initFirebaseSafe();
              return new Promise(function(resolve) {
                document.addEventListener('DOMContentLoaded', function() {
                  resolve(typeof initFirebaseSafe === 'function' ? initFirebaseSafe() : false);
                }, { once: true });
              });
            })
            .catch(function() { firebasePromise = null; return false; });
        }
        return firebasePromise;
      };

      // Returning cloud users get Firebase right away so their session and
      // cloud stations restore automatically; everyone else stays local-only
      // until they ask for cloud features.
      try {
        if (localStorage.getItem('roy_cloud_user') === '1') window.ensureFirebase();
      } catch (e) {}
    })();
