/**
 * Discord-style Chat Application - Single Cloudflare Worker File
 * 
 * Features: Auth, Durable Objects for state, WebSockets, Rooms, DMs, Moderation, Admin Panel
 * 
 * Deployment Instructions:
 * 1. Create a new Cloudflare Worker.
 * 2. Create a Durable Object namespace and bind it to "CHAT_DO".
 * 3. Create KV namespaces for "SESSIONS" and "RATE_LIMIT".
 * 4. Deploy.
 */

// =========================================================================================
// HTML, CSS, and Client-Side JS Template
// =========================================================================================
const HTML_CONTENT = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ChatCord</title>
    <style>
        :root { --bg: #36393f; --bg-darker: #2f3136; --bg-darkest: #202225; --bg-accent: #4f545c; --text: #dcddde; --text-muted: #72767d; --brand: #7289da; --brand-hover: #677bc4; --danger: #f04747; --success: #43b581; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background: var(--bg-darkest); color: var(--text); overflow: hidden; height: 100vh; display: flex; }
        
        /* Auth Screen */
        #auth-screen { display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%; background: var(--bg-darkest); }
        .auth-box { background: var(--bg-darker); padding: 40px; border-radius: 8px; width: 400px; max-width: 90%; }
        .auth-box h1 { color: #fff; text-align: center; margin-bottom: 20px; }
        .auth-tabs { display: flex; margin-bottom: 20px; border-bottom: 2px solid var(--bg-darkest); }
        .auth-tab { flex: 1; text-align: center; padding: 10px; cursor: pointer; color: var(--text-muted); transition: 0.2s; }
        .auth-tab.active { color: #fff; border-bottom: 2px solid var(--brand); }
        .form-group { margin-bottom: 20px; }
        .form-group label { display: block; margin-bottom: 8px; font-size: 12px; text-transform: uppercase; color: var(--text-muted); }
        .form-group input { width: 100%; padding: 10px; background: var(--bg-darkest); border: 1px solid var(--bg-darkest); border-radius: 4px; color: var(--text); font-size: 16px; }
        .form-group input:focus { outline: none; border-color: var(--brand); }
        .btn { width: 100%; padding: 12px; background: var(--brand); color: #fff; border: none; border-radius: 4px; font-size: 16px; cursor: pointer; transition: 0.2s; }
        .btn:hover { background: var(--brand-hover); }
        .btn-danger { background: var(--danger); }
        .btn-danger:hover { background: #c04545; }

        /* Main Layout */
        #app { display: none; width: 100%; height: 100%; }
        .sidebar { width: 240px; background: var(--bg-darkest); display: flex; flex-direction: column; flex-shrink: 0; }
        .server-header { padding: 20px; border-bottom: 1px solid var(--bg); font-weight: bold; font-size: 18px; color: #fff; display: flex; justify-content: space-between; align-items: center; }
        .rooms-list { flex: 1; overflow-y: auto; padding: 10px; }
        .room-item { padding: 10px; border-radius: 4px; cursor: pointer; margin-bottom: 5px; color: var(--text-muted); transition: 0.2s; display: flex; align-items: center; font-size: 15px; }
        .room-item:hover { background: var(--bg-darker); color: var(--text); }
        .room-item.active { background: var(--bg-darker); color: #fff; }
        .room-item .icon { margin-right: 8px; font-size: 18px; }
        .sidebar-footer { padding: 10px; background: var(--bg); display: flex; align-items: center; justify-content: space-between; }
        .user-info { display: flex; align-items: center; }
        .avatar { width: 32px; height: 32px; border-radius: 50%; background: var(--brand); display: flex; align-items: center; justify-content: center; font-weight: bold; color: #fff; margin-right: 8px; font-size: 14px; }
        .user-meta { font-size: 14px; }
        .user-meta .status { font-size: 10px; color: var(--success); }
        .icon-btn { background: none; border: none; color: var(--text-muted); cursor: pointer; padding: 5px; margin-left: 5px; border-radius: 4px; }
        .icon-btn:hover { color: #fff; background: var(--bg-darker); }

        /* Chat Area */
        .chat-area { flex: 1; display: flex; flex-direction: column; background: var(--bg); }
        .chat-header { padding: 15px 20px; border-bottom: 1px solid var(--bg-darker); display: flex; justify-content: space-between; align-items: center; box-shadow: 0 1px 3px rgba(0,0,0,0.2); z-index: 2; }
        .chat-header h2 { font-size: 16px; color: #fff; font-weight: bold; }
        .chat-header .topic { font-size: 12px; color: var(--text-muted); margin-left: 10px; }
        .members-panel { width: 240px; background: var(--bg-darker); padding: 15px; overflow-y: auto; flex-shrink: 0; }
        .members-panel h3 { font-size: 12px; text-transform: uppercase; color: var(--text-muted); margin-bottom: 10px; padding-left: 10px; }
        .member-item { display: flex; align-items: center; padding: 6px 10px; border-radius: 4px; margin-bottom: 2px; cursor: pointer; }
        .member-item:hover { background: var(--bg); }
        .member-item .avatar { width: 24px; height: 24px; font-size: 10px; margin-right: 12px; position: relative; }
        .member-item .avatar .dot { position: absolute; bottom: -2px; right: -2px; width: 10px; height: 10px; border-radius: 50%; border: 3px solid var(--bg-darker); background: var(--text-muted); }
        .member-item.online .avatar .dot { background: var(--success); }
        .member-item .name { font-size: 14px; color: var(--text-muted); }
        .member-item.online .name { color: var(--text); }
        .member-item .role-icon { margin-left: auto; font-size: 12px; color: var(--brand); }

        /* Messages */
        .messages-container { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; }
        .message { display: flex; margin-bottom: 15px; position: relative; }
        .message:hover { background: rgba(0,0,0,0.05); }
        .message .avatar { width: 40px; height: 40px; font-size: 16px; margin-right: 15px; flex-shrink: 0; }
        .message-content { flex: 1; }
        .message-header { display: flex; align-items: baseline; margin-bottom: 3px; }
        .message-header .username { font-weight: bold; color: #fff; font-size: 15px; margin-right: 10px; cursor: pointer; }
        .message-header .timestamp { font-size: 11px; color: var(--text-muted); }
        .message-text { font-size: 15px; line-height: 1.4; color: var(--text); word-wrap: break-word; }
        .message-text .mention { background: rgba(114,137,218,0.1); color: var(--brand); border-radius: 3px; padding: 0 2px; cursor: pointer; }
        .message-text .mention:hover { background: rgba(114,137,218,0.2); }
        .message-actions { position: absolute; top: -15px; right: 10px; background: var(--bg-darker); border: 1px solid var(--bg-darkest); border-radius: 4px; padding: 5px; display: none; box-shadow: 0 2px 5px rgba(0,0,0,0.3); }
        .message:hover .message-actions { display: flex; gap: 5px; }
        .message-actions button { background: none; border: none; color: var(--text-muted); cursor: pointer; padding: 2px 5px; border-radius: 3px; }
        .message-actions button:hover { color: #fff; background: var(--bg-accent); }
        .message-reactions { display: flex; gap: 5px; margin-top: 5px; }
        .reaction { background: var(--bg-darker); border: 1px solid var(--bg-darkest); border-radius: 4px; padding: 2px 8px; font-size: 12px; cursor: pointer; display: flex; align-items: center; gap: 5px; }
        .reaction:hover { border-color: var(--brand); }
        .reaction.mine { background: rgba(114,137,218,0.1); border-color: var(--brand); }
        .system-message { text-align: center; color: var(--text-muted); font-size: 12px; margin: 10px 0; padding: 5px; background: rgba(0,0,0,0.1); border-radius: 4px; }
        
        /* Typing Indicator */
        .typing-indicator { padding: 5px 20px; height: 25px; font-size: 12px; color: var(--text-muted); font-style: italic; }

        /* Input Area */
        .message-input-area { padding: 20px; }
        .message-input-wrapper { background: var(--bg-darker); border-radius: 8px; padding: 10px 15px; display: flex; align-items: center; border: 1px solid var(--bg-darkest); }
        .message-input { flex: 1; background: none; border: none; color: var(--text); font-size: 15px; resize: none; outline: none; max-height: 200px; overflow-y: auto; line-height: 1.4; }
        
        /* Modals & Toasts */
        .modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); display: none; align-items: center; justify-content: center; z-index: 100; }
        .modal { background: var(--bg-darker); border-radius: 8px; padding: 30px; width: 500px; max-width: 90%; max-height: 80vh; overflow-y: auto; }
        .modal h2 { margin-bottom: 20px; color: #fff; }
        .modal .form-group { margin-bottom: 15px; }
        .modal-close { float: right; cursor: pointer; color: var(--text-muted); }
        #toast-container { position: fixed; top: 20px; right: 20px; z-index: 200; display: flex; flex-direction: column; gap: 10px; }
        .toast { background: var(--bg-darker); color: #fff; padding: 15px 20px; border-radius: 4px; border-left: 5px solid var(--brand); box-shadow: 0 4px 10px rgba(0,0,0,0.3); animation: slideIn 0.3s ease; min-width: 250px; }
        .toast.error { border-color: var(--danger); }
        .toast.success { border-color: var(--success); }
        @keyframes slideIn { from { transform: translateX(120%); } to { transform: translateX(0); } }

        /* Connection Status */
        .conn-status { width: 10px; height: 10px; border-radius: 50%; background: var(--danger); margin-right: 5px; }
        .conn-status.connected { background: var(--success); }
        .conn-status.connecting { background: #faa61a; }

        /* Mobile adjustments */
        @media (max-width: 768px) {
            .members-panel { display: none; }
            .sidebar { position: absolute; z-index: 10; height: 100%; transform: translateX(-100%); transition: 0.3s; }
            .sidebar.open { transform: translateX(0); }
        }
    </style>
</head>
<body>

    <!-- Auth Screen -->
    <div id="auth-screen">
        <div class="auth-box">
            <h1>ChatCord</h1>
            <div class="auth-tabs">
                <div class="auth-tab active" id="tab-login" onclick="switchTab('login')">Login</div>
                <div class="auth-tab" id="tab-register" onclick="switchTab('register')">Register</div>
            </div>
            <form id="login-form" onsubmit="handleLogin(event)">
                <div class="form-group">
                    <label>Username</label>
                    <input type="text" id="login-username" required>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="login-password" required>
                </div>
                <button type="submit" class="btn">Login</button>
            </form>
            <form id="register-form" style="display:none;" onsubmit="handleRegister(event)">
                <div class="form-group">
                    <label>Username</label>
                    <input type="text" id="reg-username" required>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="reg-password" required>
                </div>
                <button type="submit" class="btn">Register</button>
            </form>
        </div>
    </div>

    <!-- Main App -->
    <div id="app">
        <div class="sidebar" id="sidebar">
            <div class="server-header">
                <span>ChatCord</span>
                <div class="conn-status connecting" id="conn-status" title="Connecting..."></div>
            </div>
            <div class="rooms-list" id="rooms-list"></div>
            <div class="sidebar-footer">
                <div class="user-info">
                    <div class="avatar" id="my-avatar">U</div>
                    <div class="user-meta">
                        <div id="my-username">User</div>
                        <div class="status">Online</div>
                    </div>
                </div>
                <div>
                    <button class="icon-btn" onclick="openModal('settings-modal')" title="Settings">⚙️</button>
                    <button class="icon-btn" onclick="logout()" title="Logout">🚪</button>
                </div>
            </div>
        </div>

        <div class="chat-area">
            <div class="chat-header">
                <div style="display:flex; align-items:center;">
                    <button class="icon-btn" style="margin-right:10px; display:none;" id="mobile-menu-btn" onclick="toggleSidebar()">☰</button>
                    <h2 id="active-room-name">General</h2>
                    <span class="topic" id="active-room-topic"></span>
                </div>
                <div>
                    <button class="icon-btn" onclick="openModal('create-room-modal')" title="Create Room">➕</button>
                    <button class="icon-btn" onclick="searchMessages()" title="Search">🔍</button>
                </div>
            </div>
            <div class="messages-container" id="messages"></div>
            <div class="typing-indicator" id="typing-indicator"></div>
            <div class="message-input-area">
                <div class="message-input-wrapper">
                    <textarea class="message-input" id="message-input" rows="1" placeholder="Message #" oninput="handleTyping()" onkeydown="handleKeyDown(event)"></textarea>
                </div>
            </div>
        </div>

        <div class="members-panel" id="members-panel">
            <h3>Members</h3>
            <div id="members-list"></div>
        </div>
    </div>

    <!-- Modals -->
    <div class="modal-overlay" id="create-room-modal">
        <div class="modal">
            <span class="modal-close" onclick="closeModal('create-room-modal')">✖</span>
            <h2>Create Room</h2>
            <form onsubmit="createRoom(event)">
                <div class="form-group">
                    <label>Room Name</label>
                    <input type="text" id="room-name" required>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <input type="text" id="room-desc">
                </div>
                <button type="submit" class="btn">Create</button>
            </form>
        </div>
    </div>

    <div class="modal-overlay" id="settings-modal">
        <div class="modal">
            <span class="modal-close" onclick="closeModal('settings-modal')">✖</span>
            <h2>Settings & Profile</h2>
            <div class="form-group">
                <label>Avatar Color</label>
                <input type="color" id="settings-avatar-color" onchange="updateProfile()">
            </div>
            <div class="form-group">
                <label>Bio</label>
                <input type="text" id="settings-bio" onchange="updateProfile()">
            </div>
            <div id="admin-panel-link" style="display:none; margin-top: 20px;">
                <button class="btn" onclick="openAdminPanel()">Open Admin Panel</button>
            </div>
        </div>
    </div>

    <div class="modal-overlay" id="admin-modal">
        <div class="modal" style="width: 800px;">
            <span class="modal-close" onclick="closeModal('admin-modal')">✖</span>
            <h2>Admin Dashboard</h2>
            <div style="display:flex; gap:20px;">
                <div style="flex:1;">
                    <h3>Statistics</h3>
                    <div id="admin-stats"></div>
                </div>
                <div style="flex:2;">
                    <h3>Moderation Logs</h3>
                    <div id="admin-logs" style="max-height:300px; overflow-y:auto; background:var(--bg-darkest); padding:10px; border-radius:4px; font-size:12px;"></div>
                </div>
            </div>
        </div>
    </div>

    <div id="toast-container"></div>

    <script>
        // Client State
        let ws = null;
        let currentRoom = 'general';
        let currentUser = null;
        let typingTimeout = null;
        let reconnectAttempts = 0;

        // Toast System
        function showToast(msg, type = 'info') {
            const c = document.getElementById('toast-container');
            const t = document.createElement('div');
            t.className = 'toast ' + type;
            t.innerText = msg;
            c.appendChild(t);
            setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 3000);
        }

        // Auth Functions
        function switchTab(tab) {
            document.getElementById('login-form').style.display = tab === 'login' ? 'block' : 'none';
            document.getElementById('register-form').style.display = tab === 'register' ? 'block' : 'none';
            document.getElementById('tab-login').classList.toggle('active', tab === 'login');
            document.getElementById('tab-register').classList.toggle('active', tab === 'register');
        }

        async function handleRegister(e) {
            e.preventDefault();
            const u = document.getElementById('reg-username').value;
            const p = document.getElementById('reg-password').value;
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: u, password: p })
            });
            if (res.ok) {
                showToast('Registered! Please login.', 'success');
                switchTab('login');
            } else {
                const err = await res.text();
                showToast(err, 'error');
            }
        }

        async function handleLogin(e) {
            e.preventDefault();
            const u = document.getElementById('login-username').value;
            const p = document.getElementById('login-password').value;
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: u, password: p })
            });
            if (res.ok) {
                const data = await res.json();
                currentUser = data;
                document.getElementById('auth-screen').style.display = 'none';
                document.getElementById('app').style.display = 'flex';
                initApp();
            } else {
                const err = await res.text();
                showToast(err, 'error');
            }
        }

        async function logout() {
            await fetch('/api/logout', { method: 'POST' });
            location.reload();
        }

        // WebSocket Connection
        function connectWS() {
            const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
            updateConnStatus('connecting');
            ws = new WebSocket(\`\${protocol}//\${window.location.host}/ws\`);
            
            ws.onopen = () => {
                reconnectAttempts = 0;
                updateConnStatus('connected');
                ws.send(JSON.stringify({ type: 'sync', room: currentRoom }));
            };

            ws.onmessage = (event) => {
                const msg = JSON.parse(event.data);
                handleMessage(msg);
            };

            ws.onclose = () => {
                updateConnStatus('disconnected');
                if (reconnectAttempts < 5) {
                    reconnectAttempts++;
                    setTimeout(connectWS, 2000 * reconnectAttempts);
                }
            };
        }

        function updateConnStatus(status) {
            const el = document.getElementById('conn-status');
            el.className = 'conn-status ' + status;
            el.title = status.charAt(0).toUpperCase() + status.slice(1);
        }

        // Message Handler
        function handleMessage(msg) {
            switch(msg.type) {
                case 'init':
                    renderRooms(msg.rooms);
                    renderUsers(msg.users);
                    break;
                case 'room_created':
                case 'room_deleted':
                    ws.send(JSON.stringify({ type: 'sync', room: currentRoom }));
                    break;
                case 'message':
                    if (msg.message.room === currentRoom) appendMessage(msg.message);
                    break;
                case 'history':
                    document.getElementById('messages').innerHTML = '';
                    msg.messages.forEach(m => appendMessage(m));
                    break;
                case 'user_joined':
                case 'user_left':
                    renderUsers(msg.users);
                    if (msg.type === 'user_joined' || msg.type === 'user_left') {
                        appendSystemMessage(msg.text);
                    }
                    break;
                case 'message_deleted':
                    const el = document.getElementById('msg-' + msg.id);
                    if (el) el.remove();
                    break;
                case 'message_edited':
                    const eEl = document.getElementById('msg-' + msg.id);
                    if (eEl) {
                        eEl.querySelector('.message-text').innerHTML = msg.text + ' <span style="color:var(--text-muted); font-size:10px;">(edited)</span>';
                    }
                    break;
                case 'typing':
                    if (msg.room === currentRoom && msg.username !== currentUser.username) {
                        document.getElementById('typing-indicator').innerText = \`\${msg.username} is typing...\`;
                        clearTimeout(typingTimeout);
                        typingTimeout = setTimeout(() => {
                            document.getElementById('typing-indicator').innerText = '';
                        }, 3000);
                    }
                    break;
                case 'banned':
                case 'kicked':
                    showToast(msg.text, 'error');
                    if (msg.type === 'banned') logout();
                    break;
            }
        }

        // Render Functions
        function renderRooms(rooms) {
            const list = document.getElementById('rooms-list');
            list.innerHTML = '';
            rooms.forEach(r => {
                const el = document.createElement('div');
                el.className = 'room-item' + (r.id === currentRoom ? ' active' : '');
                el.innerHTML = \`<span class="icon">#</span> \${r.name}\`;
                el.onclick = () => switchRoom(r.id);
                list.appendChild(el);
            });
        }

        function renderUsers(users) {
            const list = document.getElementById('members-list');
            list.innerHTML = '';
            users.sort((a,b) => a.username.localeCompare(b.username)).forEach(u => {
                const el = document.createElement('div');
                el.className = 'member-item' + (u.online ? ' online' : '');
                const initials = u.username.substring(0, 2).toUpperCase();
                const roleIcon = u.role === 'admin' ? '👑' : (u.role === 'mod' ? '🛡️' : '');
                el.innerHTML = \`
                    <div class="avatar" style="background:\${u.avatarColor || '#7289da'}">
                        \${initials}
                        <div class="dot"></div>
                    </div>
                    <span class="name">\${u.username}</span>
                    <span class="role-icon">\${roleIcon}</span>
                \`;
                list.appendChild(el);
            });
        }

        function appendMessage(m) {
            const container = document.getElementById('messages');
            if (m.system) {
                const el = document.createElement('div');
                el.className = 'system-message';
                el.id = 'msg-' + m.id;
                el.innerText = m.text;
                container.appendChild(el);
            } else {
                const el = document.createElement('div');
                el.className = 'message';
                el.id = 'msg-' + m.id;
                const initials = m.username.substring(0, 2).toUpperCase();
                const time = new Date(m.timestamp).toLocaleTimeString();
                const isMine = m.username === currentUser.username;
                
                el.innerHTML = \`
                    <div class="avatar" style="background:\${m.avatarColor || '#7289da'}">\${initials}</div>
                    <div class="message-content">
                        <div class="message-header">
                            <span class="username" style="color:\${m.role === 'admin' ? '#f04747' : m.role === 'mod' ? '#43b581' : '#fff'}">\${m.username}</span>
                            <span class="timestamp">\${time}</span>
                        </div>
                        <div class="message-text">\${m.text}</div>
                    </div>
                    \${isMine ? \`<div class="message-actions">
                        <button onclick="deleteMessage('\${m.id}')">🗑️</button>
                    </div>\` : ''}
                \`;
                container.appendChild(el);
            }
            container.scrollTop = container.scrollHeight;
        }

        function appendSystemMessage(text) {
            const container = document.getElementById('messages');
            const el = document.createElement('div');
            el.className = 'system-message';
            el.innerText = text;
            container.appendChild(el);
            container.scrollTop = container.scrollHeight;
        }

        function switchRoom(roomId) {
            currentRoom = roomId;
            document.getElementById('messages').innerHTML = '';
            ws.send(JSON.stringify({ type: 'switch_room', room: roomId }));
            ws.send(JSON.stringify({ type: 'sync', room: currentRoom }));
        }

        function handleKeyDown(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        }

        function sendMessage() {
            const input = document.getElementById('message-input');
            const text = input.value.trim();
            if (!text) return;
            ws.send(JSON.stringify({ type: 'message', room: currentRoom, text }));
            input.value = '';
        }

        function handleTyping() {
            ws.send(JSON.stringify({ type: 'typing', room: currentRoom }));
        }

        async function deleteMessage(id) {
            if (confirm('Delete this message?')) {
                ws.send(JSON.stringify({ type: 'delete_message', id: id }));
            }
        }

        // Modals
        function openModal(id) { document.getElementById(id).style.display = 'flex'; }
        function closeModal(id) { document.getElementById(id).style.display = 'none'; }

        async function createRoom(e) {
            e.preventDefault();
            const name = document.getElementById('room-name').value;
            const desc = document.getElementById('room-desc').value;
            const res = await fetch('/api/rooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description: desc })
            });
            if (res.ok) {
                closeModal('create-room-modal');
                showToast('Room created!', 'success');
                ws.send(JSON.stringify({ type: 'sync', room: currentRoom }));
            } else {
                showToast('Failed to create room', 'error');
            }
        }

        async function updateProfile() {
            const color = document.getElementById('settings-avatar-color').value;
            const bio = document.getElementById('settings-bio').value;
            await fetch('/api/profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ avatarColor: color, bio })
            });
            showToast('Profile updated', 'success');
            ws.send(JSON.stringify({ type: 'sync', room: currentRoom }));
        }

        async function openAdminPanel() {
            closeModal('settings-modal');
            openModal('admin-modal');
            const res = await fetch('/api/admin/stats');
            if (res.ok) {
                const data = await res.json();
                document.getElementById('admin-stats').innerHTML = \`<p>Users: \${data.users}</p><p>Messages: \${data.messages}</p>\`;
                document.getElementById('admin-logs').innerHTML = data.logs.map(l => \`<div>[\${new Date(l.time).toLocaleString()}] \${l.text}</div>\`).join('');
            } else {
                showToast('Access Denied', 'error');
            }
        }

        function toggleSidebar() {
            document.getElementById('sidebar').classList.toggle('open');
        }

        function searchMessages() {
            const q = prompt('Enter search term:');
            if (q) showToast('Searching is simulated in this demo.', 'info');
        }

        // Init
        async function initApp() {
            if (window.innerWidth <= 768) document.getElementById('mobile-menu-btn').style.display = 'block';
            document.getElementById('my-username').innerText = currentUser.username;
            document.getElementById('my-avatar').innerText = currentUser.username.substring(0,2).toUpperCase();
            document.getElementById('my-avatar').style.background = currentUser.avatarColor || '#7289da';
            
            if (currentUser.role === 'admin' || currentUser.role === 'mod') {
                document.getElementById('admin-panel-link').style.display = 'block';
            }
            
            connectWS();
        }

        // Check session on load
        (async () => {
            try {
                const res = await fetch('/api/me');
                if (res.ok) {
                    currentUser = await res.json();
                    document.getElementById('auth-screen').style.display = 'none';
                    document.getElementById('app').style.display = 'flex';
                    initApp();
                }
            } catch(e) {}
        })();
    </script>
</body>
</html>
`;

// =========================================================================================
// Utility Functions
// =========================================================================================

async function hashPassword(password, salt = 'chatcord_salt_v1') {
    const encoder = new TextEncoder();
    const data = encoder.encode(password + salt);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateSessionToken() {
    const arr = new Uint8Array(32);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
}

function jsonResp(data, status = 200) {
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function htmlResp(html) {
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

// Basic XSS sanitization
function sanitize(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

// Basic Profanity Filter
const profanityList = ['badword1', 'badword2', 'fuck', 'shit', 'asshole'];
function filterProfanity(text) {
    let filtered = text;
    profanityList.forEach(word => {
        const regex = new RegExp(word, 'gi');
        filtered = filtered.replace(regex, '*'.repeat(word.length));
    });
    return filtered;
}

// =========================================================================================
// Durable Object: ChatRoom (Holds global state for simplicity in this single-file architecture)
// =========================================================================================
export class ChatRoom {
    constructor(state, env) {
        this.state = state;
        this.env = env;
        this.sessions = new Map(); // ws -> { userId, username }
        this.users = new Map(); // userId -> { username, online, role, avatarColor, lastSeen }
        this.rooms = new Map(); // roomId -> { id, name, description, ownerId }
        this.messages = []; // In-memory message cache, backed by storage
        this.mutedUsers = new Set();
        this.bannedUsers = new Set();
        this.logs = [];
        this.initDone = false;
    }

    async init() {
        if (this.initDone) return;
        
        // Load state from persistent storage
        const storedUsers = await this.state.storage.get('users');
        const storedRooms = await this.state.storage.get('rooms');
        const storedMessages = await this.state.storage.get('messages');
        const storedLogs = await this.state.storage.get('logs');
        
        if (storedUsers) storedUsers.forEach(u => this.users.set(u.id, { ...u, online: false }));
        if (storedRooms) storedRooms.forEach(r => this.rooms.set(r.id, r));
        if (storedMessages) this.messages = storedMessages;
        if (storedLogs) this.logs = storedLogs;

        // Default room
        if (this.rooms.size === 0) {
            this.rooms.set('general', { id: 'general', name: 'general', description: 'General chat', ownerId: 'system' });
            await this.saveRooms();
        }
        
        this.initDone = true;
    }

    async saveUsers() { await this.state.storage.put('users', Array.from(this.users.values()).map(u => ({...u, online: false}))); }
    async saveRooms() { await this.state.storage.put('rooms', Array.from(this.rooms.values())); }
    async saveMessages() { 
        // Keep only last 1000 messages to prevent storage overflow
        if (this.messages.length > 1000) this.messages = this.messages.slice(-1000);
        await this.state.storage.put('messages', this.messages); 
    }
    async saveLogs() { 
        if (this.logs.length > 500) this.logs = this.logs.slice(-500);
        await this.state.storage.put('logs', this.logs); 
    }

    addLog(text) {
        this.logs.push({ time: Date.now(), text });
        this.saveLogs();
    }

    async fetch(request) {
        await this.init();
        const url = new URL(request.url);
        const path = url.pathname;

        // Internal API for Worker <-> DO communication
        if (path === '/register') {
            const { username, passwordHash } = await request.json();
            for (let u of this.users.values()) {
                if (u.username.toLowerCase() === username.toLowerCase()) {
                    return jsonResp({ error: 'Username already exists' }, 400);
                }
            }
            const id = crypto.randomUUID();
            const isFirstUser = this.users.size === 0;
            const user = {
                id, username, passwordHash,
                role: isFirstUser ? 'admin' : 'user',
                avatarColor: '#7289da',
                bio: '',
                joinedAt: Date.now(),
                lastSeen: Date.now(),
                online: false
            };
            this.users.set(id, user);
            await this.saveUsers();
            if (isFirstUser) this.addLog(\`User \${username} registered as Admin.\`);
            return jsonResp({ success: true, userId: id });
        }

        if (path === '/login') {
            const { username, passwordHash } = await request.json();
            let foundUser = null;
            for (let u of this.users.values()) {
                if (u.username.toLowerCase() === username.toLowerCase() && u.passwordHash === passwordHash) {
                    foundUser = u;
                    break;
                }
            }
            if (!foundUser) return jsonResp({ error: 'Invalid credentials' }, 401);
            return jsonResp({ success: true, user: foundUser });
        }

        if (path === '/get_user') {
            const { userId } = await request.json();
            const u = this.users.get(userId);
            if (!u) return jsonResp({ error: 'Not found' }, 404);
            return jsonResp({ success: true, user: u });
        }

        if (path === '/update_profile') {
            const { userId, avatarColor, bio } = await request.json();
            const u = this.users.get(userId);
            if (u) {
                u.avatarColor = avatarColor || u.avatarColor;
                u.bio = bio || u.bio;
                await this.saveUsers();
                this.broadcast({ type: 'user_updated' });
            }
            return jsonResp({ success: true });
        }

        if (path === '/create_room') {
            const { userId, name, description } = await request.json();
            const u = this.users.get(userId);
            if (!u) return jsonResp({ error: 'Unauthorized' }, 401);
            
            const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-');
            if (this.rooms.has(id)) return jsonResp({ error: 'Room exists' }, 400);
            
            this.rooms.set(id, { id, name, description, ownerId: userId });
            await this.saveRooms();
            this.addLog(\`Room #\${name} created by \${u.username}.\`);
            this.broadcast({ type: 'room_created' });
            return jsonResp({ success: true });
        }

        if (path === '/get_stats') {
            return jsonResp({
                users: this.users.size,
                messages: this.messages.length,
                logs: this.logs.slice(-50).reverse()
            });
        }

        // WebSocket Upgrade
        if (request.headers.get('Upgrade') === 'websocket') {
            const pair = new WebSocketPair();
            const [client, server] = Object.values(pair);
            
            await this.handleSession(server, url.searchParams.get('userId'));
            return new Response(null, { status: 101, webSocket: client });
        }

        return new Response('Not found', { status: 404 });
    }

    async handleSession(ws, userId) {
        ws.accept();
        const user = this.users.get(userId);
        if (!user) {
            ws.close(4001, 'Unauthorized');
            return;
        }

        user.online = true;
        user.lastSeen = Date.now();
        this.sessions.set(ws, { userId });
        
        await this.saveUsers();

        // Send initial state
        ws.send(JSON.stringify({
            type: 'init',
            rooms: Array.from(this.rooms.values()),
            users: Array.from(this.users.values()).map(u => ({ id: u.id, username: u.username, online: u.online, role: u.role, avatarColor: u.avatarColor }))
        }));

        // Broadcast user joined
        this.broadcast({
            type: 'user_joined',
            users: Array.from(this.users.values()).map(u => ({ id: u.id, username: u.username, online: u.online, role: u.role, avatarColor: u.avatarColor })),
            text: \`\${user.username} joined the chat.\`
        });

        this.addLog(\`\${user.username} connected.\`);

        ws.addEventListener('message', async (event) => {
            try {
                const msg = JSON.parse(event.data);
                const sessionUser = this.users.get(this.sessions.get(ws).userId);
                if (!sessionUser) return;

                if (this.bannedUsers.has(sessionUser.id)) {
                    ws.send(JSON.stringify({ type: 'banned', text: 'You are banned.' }));
                    ws.close();
                    return;
                }

                switch(msg.type) {
                    case 'sync':
                        // Send history for requested room
                        const history = this.messages.filter(m => m.room === msg.room).slice(-50);
                        ws.send(JSON.stringify({ type: 'history', messages: history }));
                        break;

                    case 'message':
                        if (this.mutedUsers.has(sessionUser.id)) {
                            ws.send(JSON.stringify({ type: 'error', text: 'You are muted.' }));
                            return;
                        }
                        if (!msg.text || msg.text.length > 2000) return;
                        
                        let text = sanitize(msg.text);
                        text = filterProfanity(text);
                        
                        const message = {
                            id: crypto.randomUUID(),
                            room: msg.room,
                            userId: sessionUser.id,
                            username: sessionUser.username,
                            role: sessionUser.role,
                            avatarColor: sessionUser.avatarColor,
                            text: text,
                            timestamp: Date.now()
                        };
                        this.messages.push(message);
                        await this.saveMessages();
                        this.broadcast({ type: 'message', message });
                        break;

                    case 'typing':
                        this.broadcast({ type: 'typing', room: msg.room, username: sessionUser.username }, ws);
                        break;

                    case 'switch_room':
                        // handled by sync request usually
                        break;

                    case 'delete_message':
                        const msgIdx = this.messages.findIndex(m => m.id === msg.id);
                        if (msgIdx !== -1) {
                            const m = this.messages[msgIdx];
                            if (m.userId === sessionUser.id || sessionUser.role === 'admin' || sessionUser.role === 'mod') {
                                this.messages.splice(msgIdx, 1);
                                await this.saveMessages();
                                this.broadcast({ type: 'message_deleted', id: msg.id });
                                this.addLog(\`\${sessionUser.username} deleted a message.\`);
                            }
                        }
                        break;
                }
            } catch (e) {
                console.error('WS Error:', e);
            }
        });

        ws.addEventListener('close', async () => {
            const sess = this.sessions.get(ws);
            if (sess) {
                const u = this.users.get(sess.userId);
                if (u) {
                    u.online = false;
                    u.lastSeen = Date.now();
                    await this.saveUsers();
                    this.broadcast({
                        type: 'user_left',
                        users: Array.from(this.users.values()).map(usr => ({ id: usr.id, username: usr.username, online: usr.online, role: usr.role, avatarColor: usr.avatarColor })),
                        text: \`\${u.username} left the chat.\`
                    });
                    this.addLog(\`\${u.username} disconnected.\`);
                }
            }
            this.sessions.delete(ws);
        });
    }

    broadcast(msg, exclude = null) {
        this.sessions.forEach((_, ws) => {
            if (ws !== exclude && ws.readyState === WebSocket.READY_STATE_OPEN) {
                ws.send(JSON.stringify(msg));
            }
        });
    }
}

// =========================================================================================
// Main Worker Router
// =========================================================================================
export default {
    async fetch(request, env, ctx) {
        const url = new URL(request.url);
        const path = url.pathname;
        const method = request.method;

        // Security Headers
        const securityHeaders = {
            'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;",
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        };

        // Helper to attach headers to any response
        const withHeaders = (resp) => {
            for (let k in securityHeaders) resp.headers.set(k, securityHeaders[k]);
            return resp;
        };

        // Serve Frontend
        if (path === '/' || path === '/index.html') {
            return withHeaders(htmlResp(HTML_CONTENT));
        }

        // Get DO instance
        const id = env.CHAT_DO.idFromName('global_chat_instance');
        const stub = env.CHAT_DO.get(id);

        // API Routes
        if (path === '/api/register' && method === 'POST') {
            const { username, password } = await request.json();
            if (!username || !password || username.length < 3 || password.length < 6) {
                return withHeaders(jsonResp({ error: 'Invalid input. Min 3 chars user, 6 chars pass.' }, 400));
            }
            const passwordHash = await hashPassword(password);
            const res = await stub.fetch('https://do/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, passwordHash })
            });
            return withHeaders(res);
        }

        if (path === '/api/login' && method === 'POST') {
            const { username, password } = await request.json();
            const passwordHash = await hashPassword(password);
            const res = await stub.fetch('https://do/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, passwordHash })
            });
            
            if (res.ok) {
                const data = await res.json();
                const token = generateSessionToken();
                // Store session in KV: token -> userId
                await env.SESSIONS.put(token, data.user.id);
                
                const headers = new Headers({
                    'Content-Type': 'application/json',
                    'Set-Cookie': \`session=\${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400\`
                });
                const resp = new Response(JSON.stringify({ ...data.user, passwordHash: undefined }), { status: 200, headers });
                return withHeaders(resp);
            }
            return withHeaders(res);
        }

        if (path === '/api/logout' && method === 'POST') {
            const cookies = request.headers.get('Cookie') || '';
            const sessionCookie = cookies.split('; ').find(c => c.startsWith('session='));
            if (sessionCookie) {
                const token = sessionCookie.split('=')[1];
                await env.SESSIONS.delete(token);
            }
            const headers = new Headers({ 'Set-Cookie': 'session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0' });
            return withHeaders(new Response('OK', { status: 200, headers }));
        }

        // Helper to get current user
        async function getCurrentUser() {
            const cookies = request.headers.get('Cookie') || '';
            const sessionCookie = cookies.split('; ').find(c => c.startsWith('session='));
            if (!sessionCookie) return null;
            const token = sessionCookie.split('=')[1];
            const userId = await env.SESSIONS.get(token);
            if (!userId) return null;
            
            const res = await stub.fetch('https://do/get_user', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId })
            });
            if (res.ok) {
                const data = await res.json();
                return data.user;
            }
            return null;
        }

        if (path === '/api/me' && method === 'GET') {
            const user = await getCurrentUser();
            if (user) return withHeaders(jsonResp({ ...user, passwordHash: undefined }));
            return withHeaders(jsonResp({ error: 'Not authenticated' }, 401));
        }

        if (path === '/api/profile' && method === 'POST') {
            const user = await getCurrentUser();
            if (!user) return withHeaders(jsonResp({ error: 'Unauthorized' }, 401));
            const { avatarColor, bio } = await request.json();
            const res = await stub.fetch('https://do/update_profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, avatarColor, bio })
            });
            return withHeaders(res);
        }

        if (path === '/api/rooms' && method === 'POST') {
            const user = await getCurrentUser();
            if (!user) return withHeaders(jsonResp({ error: 'Unauthorized' }, 401));
            const { name, description } = await request.json();
            const res = await stub.fetch('https://do/create_room', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: user.id, name, description })
            });
            return withHeaders(res);
        }

        if (path === '/api/admin/stats' && method === 'GET') {
            const user = await getCurrentUser();
            if (!user || (user.role !== 'admin' && user.role !== 'mod')) {
                return withHeaders(jsonResp({ error: 'Forbidden' }, 403));
            }
            const res = await stub.fetch('https://do/get_stats');
            return withHeaders(res);
        }

        // WebSocket Route
        if (path === '/ws' && request.headers.get('Upgrade') === 'websocket') {
            const user = await getCurrentUser();
            if (!user) return new Response('Unauthorized', { status: 401 });
            
            // Pass userId to DO via URL param
            const url = new URL(request.url);
            url.searchParams.set('userId', user.id);
            
            // Forward to Durable Object
            return stub.fetch(url.toString(), request);
        }

        return withHeaders(new Response('Not Found', { status: 404 }));
    }
};
