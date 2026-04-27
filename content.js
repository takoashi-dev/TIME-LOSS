(function() {
    // 1. スタイルの定義
    const style = document.createElement('style');
    style.id = 'anti-yt-style';
    style.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Noto+Sans+JP:wght@300;500&display=swap');

        /* 段階的モノクロ用のフィルタコンテナ */
        #anti-yt-visual-filter {
            position: fixed;
            top: 0;
            left: 0;
            width: 100vw;
            height: 100vh;
            pointer-events: none;
            z-index: 9999990;
            backdrop-filter: grayscale(0);
            transition: backdrop-filter 0.5s linear;
        }

        /* タイムカウンター（位置：260px） */
        #anti-yt-counter {
            position: fixed;
            top: 10px;
            left: 260px; 
            z-index: 9999999; 
            color: #ffb000;
            font-family: 'JetBrains Mono', monospace;
            display: none; 
            align-items: center;
            padding: 0 16px;
            background: rgba(20, 20, 20, 0.95);
            border: 1px solid rgba(255, 176, 0, 0.3);
            border-radius: 4px;
            height: 36px;
            pointer-events: none;
            box-shadow: 0 4px 15px rgba(0,0,0,0.5);
            white-space: nowrap;
        }

        #ay-time-display-combined {
            font-size: 15px;
            font-weight: 700;
            letter-spacing: 0.05em;
            display: flex;
            align-items: center;
            gap: 4px;
        }

        .time-separator { color: #6e4c00; margin: 0 4px; }

        #anti-yt-lock {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: radial-gradient(circle at center, #121212 0%, #050505 100%);
            z-index: 10000000;
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            color: #ffb000;
            font-family: 'Noto Sans JP', sans-serif;
            transition: opacity 0.8s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .header-label {
            font-size: 11px;
            color: #6e4c00;
            letter-spacing: 0.4em;
            margin-bottom: 8px;
            text-transform: uppercase;
            font-family: 'JetBrains Mono', monospace;
        }

        #ay-preview-display {
            font-family: 'JetBrains Mono', monospace;
            font-size: 92px;
            font-weight: 400;
            margin-bottom: 5px;
        }
        
        #ay-reset-btn {
            font-size: 12px;
            color: #6e4c00;
            margin-bottom: 55px;
            cursor: pointer;
            border: 1px solid rgba(110, 76, 0, 0.3);
            padding: 6px 22px;
            border-radius: 30px;
            background: transparent;
            font-family: 'JetBrains Mono', monospace;
            transition: all 0.3s;
        }
        #ay-reset-btn:hover { color: #ffb000; border-color: #ffb000; }

        .quick-presets {
            display: flex;
            gap: 12px;
            margin-bottom: 65px;
            flex-wrap: wrap;
            justify-content: center;
        }

        .preset-btn {
            background: rgba(255, 176, 0, 0.02);
            border: 1px solid rgba(255, 176, 0, 0.15);
            color: #ffb000;
            width: 58px;
            height: 58px;
            border-radius: 50%;
            font-family: 'JetBrains Mono', monospace;
            font-size: 13px;
            cursor: pointer;
            transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        }

        .preset-btn:hover {
            border-color: #ffb000;
            background: rgba(255, 176, 0, 0.1);
            transform: translateY(-5px);
        }

        #ay-start-btn {
            background: #ffb000;
            color: #050505;
            border: none;
            padding: 20px 140px;
            font-size: 16px;
            font-weight: 700;
            letter-spacing: 0.3em;
            cursor: pointer;
            border-radius: 2px;
            transition: all 0.3s;
            font-family: 'Noto Sans JP', sans-serif;
        }
        #ay-start-btn:hover { background: #ffd000; }

        .final-screen { text-align: center; animation: ay-fade-in 1.5s ease; }
        @keyframes ay-fade-in { from { opacity: 0; } to { opacity: 1; } }
        .next-card {
            padding: 20px;
            background: rgba(255, 176, 0, 0.02);
            border: 1px solid rgba(255, 176, 0, 0.1);
            color: #8a6000;
            font-size: 13px;
            margin-top: 20px;
            font-family: 'Noto Sans JP', sans-serif;
        }
        .next-card strong { color: #ffb000; display: block; margin-bottom: 5px; font-family: 'JetBrains Mono', monospace; }
        
        /* 管理用リセットボタン（デバッグ・再設定用） */
        #ay-force-reset {
            position: fixed;
            bottom: 10px;
            right: 10px;
            font-size: 10px;
            color: #333;
            cursor: pointer;
            z-index: 10000001;
            opacity: 0.3;
        }
        #ay-force-reset:hover { opacity: 1; color: #ffb000; }
    `;
    document.head.appendChild(style);

    // 状態管理
    let selectedMinutes = 0; 
    let startTime = 0;
    let limitSec = 0; 
    let isActive = false;
    let frameId = null;

    const formatFullTime = (totalSeconds) => {
        const h = Math.floor(totalSeconds / 3600);
        const m = Math.floor((totalSeconds % 3600) / 60);
        const s = Math.floor(totalSeconds % 60);
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    };

    // 同期ストレージからデータを読み込み
    const loadSyncData = () => {
        chrome.storage.sync.get(['ay_isActive', 'ay_startTime', 'ay_limitSec'], (data) => {
            if (data.ay_isActive) {
                // 期限がすでに切れていないかチェック
                const now = Date.now();
                const elapsedSec = (now - data.ay_startTime) / 1000;
                
                if (elapsedSec >= data.ay_limitSec) {
                    terminate();
                } else {
                    isActive = true;
                    startTime = data.ay_startTime;
                    limitSec = data.ay_limitSec;
                    
                    const lock = document.getElementById('anti-yt-lock');
                    if (lock) lock.style.display = 'none';
                    
                    ensureElements();
                    const limitElem = document.getElementById('ay-time-limit');
                    if (limitElem) limitElem.innerText = formatFullTime(limitSec);
                    
                    loop();
                }
            }
        });
    };

    const ensureElements = () => {
        if (!document.getElementById('anti-yt-visual-filter')) {
            const vFilter = document.createElement('div');
            vFilter.id = 'anti-yt-visual-filter';
            document.body.appendChild(vFilter);
        }
        
        let counter = document.getElementById('anti-yt-counter');
        if (!counter) {
            counter = document.createElement('div');
            counter.id = 'anti-yt-counter';
            counter.innerHTML = `
                <div id="ay-time-display-combined">
                    <span id="ay-time-now">00:00:00</span>
                    <span class="time-separator">/</span>
                    <span id="ay-time-limit" style="color: #6e4c00;">00:00:00</span>
                </div>
            `;
            document.body.appendChild(counter);
        }
        counter.style.display = isActive ? 'flex' : 'none';

        if (!document.getElementById('ay-force-reset')) {
            const btn = document.createElement('div');
            btn.id = 'ay-force-reset';
            btn.innerText = "RESET SYSTEM";
            btn.onclick = () => {
                if(confirm("システムをリセットして再設定しますか？")) {
                    chrome.storage.sync.set({ ay_isActive: false });
                    location.reload();
                }
            };
            document.body.appendChild(btn);
        }
    };

    const terminate = () => {
        isActive = false;
        chrome.storage.sync.set({ ay_isActive: false }); 
        document.querySelectorAll('video').forEach(v => { v.pause(); v.src = ""; v.load(); });
        const lock = document.getElementById('anti-yt-lock');
        if (lock) {
            lock.style.display = 'flex';
            lock.style.opacity = '1';
            lock.innerHTML = `
                <div class="final-screen">
                    <div class="header-label">Time's Up</div>
                    <h1>設定した視聴時間が終了しました</h1>
                    <p>これ以上は、あなたの未来を削ることになります。</p>
                    <div class="next-card">
                        <strong>ADVICE</strong>
                        画面を閉じ、深呼吸をして、次の行動に移りましょう。
                    </div>
                </div>
            `;
        }
        setInterval(() => {
            document.querySelectorAll('video').forEach(v => { if(!v.paused) v.pause(); });
        }, 500);
    };

    const loop = () => {
        if (!isActive) return;

        const now = Date.now();
        const elapsedSec = (now - startTime) / 1000;
        const progress = Math.min(elapsedSec / limitSec, 1.0);
        const remainingSec = Math.max(limitSec - elapsedSec, 0);

        const timeNowElem = document.getElementById('ay-time-now');
        if (timeNowElem) timeNowElem.innerText = formatFullTime(elapsedSec);

        const vFilter = document.getElementById('anti-yt-visual-filter');
        if (vFilter) {
            let grayscaleValue = 0;
            if (limitSec >= 300) { 
                if (remainingSec <= 60) grayscaleValue = 1.0 - (remainingSec / 60);
            } else {
                const delayThreshold = limitSec * 0.2;
                if (elapsedSec > delayThreshold) grayscaleValue = (elapsedSec - delayThreshold) / (limitSec - delayThreshold);
            }
            vFilter.style.backdropFilter = `grayscale(${Math.min(grayscaleValue, 1.0)})`;
        }

        if (progress >= 1.0) {
            terminate();
            return;
        }
        frameId = requestAnimationFrame(loop);
    };

    const initUI = () => {
        ensureElements();
        if (document.getElementById('anti-yt-lock')) return;

        const lock = document.createElement('div');
        lock.id = 'anti-yt-lock';
        lock.innerHTML = `
            <div class="header-label">Self-Control Interface</div>
            <h1 style="font-weight:300; margin-bottom:40px; color:rgba(255,176,0,0.8);">時間を、自分の手に取り戻す。</h1>
            <div id="ay-preview-display">00:00:00</div>
            <button id="ay-reset-btn">クリア</button>
            <div class="quick-presets">
                <button class="preset-btn" data-m="1">1分</button>
                <button class="preset-btn" data-m="5">5分</button>
                <button class="preset-btn" data-m="15">15分</button>
                <button class="preset-btn" data-m="30">30分</button>
                <button class="preset-btn" data-m="60">60分</button>
            </div>
            <button id="ay-start-btn">視聴開始</button>
        `;
        document.body.appendChild(lock);

        const updateDisplay = () => {
            const display = document.getElementById('ay-preview-display');
            if (display) display.innerText = formatFullTime(selectedMinutes * 60);
        };

        lock.querySelector('#ay-reset-btn').onclick = () => { selectedMinutes = 0; updateDisplay(); };
        lock.querySelectorAll('.preset-btn').forEach(btn => {
            btn.onclick = () => { selectedMinutes += parseInt(btn.dataset.m); updateDisplay(); };
        });
        lock.querySelector('#ay-start-btn').onclick = () => { 
            if (selectedMinutes > 0) {
                limitSec = selectedMinutes * 60;
                startTime = Date.now();
                isActive = true;

                chrome.storage.sync.set({
                    ay_isActive: true,
                    ay_startTime: startTime,
                    ay_limitSec: limitSec
                });

                const limitElem = document.getElementById('ay-time-limit');
                if (limitElem) limitElem.innerText = formatFullTime(limitSec);
                document.getElementById('anti-yt-counter').style.display = 'flex';
                lock.style.opacity = '0';
                setTimeout(() => { lock.style.display = 'none'; }, 800);
                loop();
            }
        };
        
        loadSyncData(); 
    };

    const observer = new MutationObserver(() => ensureElements());
    observer.observe(document.body, { childList: true });

    initUI();
})();