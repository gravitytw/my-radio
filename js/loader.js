// External libs loader (HLS.js + Firebase compat), sequential, non-blocking.
    (function() {
      var hlsUrl = "https://" + "cdn.jsdelivr" + ".net/npm/hls.js@1.5.15/dist/hls.min.js";
      var fbHost = "https://" + "www.gstatic" + ".com/firebasejs/10.12.2/";
      var queue = [
        hlsUrl,
        fbHost + "firebase-app-compat.js",
        fbHost + "firebase-auth-compat.js",
        fbHost + "firebase-firestore-compat.js"
      ];
      function loadNext() {
        if (!queue.length) {
          if (typeof initFirebaseSafe === 'function') initFirebaseSafe();
          return;
        }
        var sc = document.createElement('script');
        sc.src = queue.shift();
        sc.onload = loadNext;
        sc.onerror = loadNext;
        document.head.appendChild(sc);
      }
      loadNext();
    })();
