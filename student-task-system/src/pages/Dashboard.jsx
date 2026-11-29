import { useState, useEffect } from "react";
import { supabase } from "../supabase";

const APP_NAME = "TaskNova";
const TIPS = [
    "Break big tasks into 25-minute focus sessions (Pomodoro).",
    "Do the hardest task first, while your energy is highest.",
    "Review your notes within 24 hours to remember more.",
    "Put your phone in another room while studying.",
    "Write down tomorrow's top 3 tasks before you sleep.",
    "Teach a concept to someone else to test your understanding.",
    "Take a 5-minute break every hour. Your brain needs it.",
    "Start with just 5 minutes. Starting is the hardest part.",
];
const NAV = [
    ["dashboard", "🏠", "Dashboard"],
    ["tasks", "✅", "My Tasks"],
    ["analytics", "📊", "Analytics"],
    ["profile", "👤", "Profile"],
];

function Avatar({ url, name, small }) {
    return (
        <div className={"avatar" + (small ? " sm" : "")}>
            {url ? <img src={url} alt="" /> : name[0]?.toUpperCase()}
        </div>
    );
}

export default function Dashboard({ user }) {
    const [tasks, setTasks] = useState([]);
    const [profile, setProfile] = useState(null);
    const [title, setTitle] = useState("");
    const [view, setView] = useState("dashboard");
    const [q, setQ] = useState("");
    const [filter, setFilter] = useState("all");
    const [editingId, setEditingId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [busy, setBusy] = useState(false);
    const [tip, setTip] = useState(Math.floor(Date.now() / 86400000) % TIPS.length);

    // profile form
    const [nameInput, setNameInput] = useState("");
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);

    const emailName = user.email.split("@")[0];
    const displayName = profile?.username || emailName;

    const total = tasks.length;
    const completed = tasks.filter((t) => t.completed).length;
    const pending = total - completed;
    const rate = total ? Math.round((completed / total) * 100) : 0;
    const today = new Date().toLocaleDateString("en-MY", {
        weekday: "long", day: "numeric", month: "long", year: "numeric",
    });

    // READ: directly from the database (protected by Row Level Security)
    const loadTasks = async () => {
        const { data, error } = await supabase.from("tasks").select("*")
            .order("created_at", { ascending: true });
        if (error) return alert("Unable to load tasks.");
        setTasks(data);
    };
    const loadProfile = async () => {
        const { data } = await supabase.from("profiles").select("*").maybeSingle();
        setProfile(data);
        setNameInput(data?.username || "");
    };
    useEffect(() => { loadTasks(); loadProfile(); }, [user.id]);

    // WRITE: always through an Edge Function
    const callFunction = async (fn, body) => {
        setBusy(true);
        const { data, error } = await supabase.functions.invoke(fn, { body });
        setBusy(false);
        if (error) {
            let detail = error.message;
            try { const r = await error.context.json(); detail = r.error || r.message || JSON.stringify(r); } catch { }
            alert("Error: " + detail);
            return null;
        }
        return data;
    };

    const addTask = async () => {
        if (!title.trim()) return;
        if (await callFunction("create-task", { title })) { setTitle(""); loadTasks(); }
    };
    const toggleTask = async (taskId) => { if (await callFunction("toggle-task", { taskId })) loadTasks(); };
    const deleteTask = async (taskId) => {
        if (!window.confirm("Delete this task?")) return;
        if (await callFunction("delete-task", { taskId })) loadTasks();
    };
    const saveEdit = async (taskId) => {
        if (await callFunction("edit-task", { taskId, title: editTitle })) { setEditingId(null); loadTasks(); }
    };

    const pickFile = (e) => {
        const f = e.target.files[0];
        if (!f) return;
        if (!["image/png", "image/jpeg", "image/webp"].includes(f.type)) return alert("Please choose a PNG, JPG or WebP image.");
        if (f.size > 2 * 1024 * 1024) return alert("Image must be 2 MB or smaller.");
        setFile(f);
        setPreview(URL.createObjectURL(f));
    };
    const saveProfile = async () => {
        const fd = new FormData();
        if (nameInput.trim() && nameInput.trim() !== profile?.username) fd.append("username", nameInput.trim());
        if (file) fd.append("avatar", file);
        if ([...fd.keys()].length === 0) return alert("Nothing to save yet.");
        if (await callFunction("update-profile", fd)) {
            setFile(null); setPreview(null);
            await loadProfile();
            alert("Profile saved!");
        }
    };

    // Search + filter
    const visible = tasks.filter((t) =>
        t.title.toLowerCase().includes(q.toLowerCase()) &&
        (view !== "tasks" || filter === "all" || (filter === "completed") === t.completed));

    const renderTasks = (list) => list.length === 0 ? (
        <div className="empty">{q ? "No tasks match your search." : "No tasks yet. Add your first one!"}</div>
    ) : list.map((task) => (
        <div key={task.id} className={"task" + (task.completed ? " done" : "")}>
            <input type="checkbox" checked={task.completed} disabled={busy} onChange={() => toggleTask(task.id)} />
            {editingId === task.id ? (
                <>
                    <input className="field" value={editTitle} onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && saveEdit(task.id)} />
                    <button className="btn" onClick={() => saveEdit(task.id)}>Save</button>
                    <button className="btn btn-light" onClick={() => setEditingId(null)}>Cancel</button>
                </>
            ) : (
                <>
                    <span className="t-title">{task.title}</span>
                    <span className={"badge " + (task.completed ? "done" : "pend")}>
                        {task.completed ? "COMPLETED" : "PENDING"}
                    </span>
                    <button className="icon-btn" title="Edit"
                        onClick={() => { setEditingId(task.id); setEditTitle(task.title); }}>✏️</button>
                    <button className="icon-btn" title="Delete" onClick={() => deleteTask(task.id)}>🗑️</button>
                </>
            )}
        </div>
    ));

    const addRow = (
        <div className="add-row">
            <input className="field" placeholder="Enter a new task..." value={title}
                onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTask()} />
            <button className="btn" onClick={addTask} disabled={busy}>+ ADD TASK</button>
        </div>
    );
    const searchBox = (
        <input className="field search" placeholder="🔍 Search tasks..." value={q}
            onChange={(e) => setQ(e.target.value)} />
    );
    const ring = (small) => (
        <div className={"ring" + (small ? " sm" : "")}
            style={{ background: `conic-gradient(var(--green) ${rate * 3.6}deg, #232846 0)` }}>
            <div>{rate}%</div>
        </div>
    );

    // Analytics: tasks created per day, last 7 days
    const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
    const perDay = days.map((d) => tasks.filter((t) => new Date(t.created_at).toDateString() === d.toDateString()).length);
    const maxDay = Math.max(1, ...perDay);

    const heading = {
        dashboard: [`Hi, ${displayName} 👋`, "Manage your tasks efficiently"],
        tasks: ["My Tasks", "All your tasks in one place"],
        analytics: ["Analytics", "See how you are doing"],
        profile: ["Profile", "Your username and picture"],
    }[view];

    return (
        <div className="app">
            <nav className="sidebar">
                <div className="brand">{APP_NAME}</div>
                <div className="me">
                    <Avatar url={profile?.avatar_url} name={displayName} small />
                    <div className="name">{displayName}</div>
                </div>
                {NAV.map(([id, icon, label]) => (
                    <button key={id} className={"nav-btn" + (view === id ? " active" : "")} onClick={() => setView(id)}>
                        <span>{icon}</span><span>{label}</span>
                    </button>
                ))}
                <div className="spacer" />
                <button className="nav-btn" onClick={() => supabase.auth.signOut()}><span>🚪</span><span>Logout</span></button>
            </nav>

            <main className="main">
                <div className="top">
                    <div><h1>{heading[0]}</h1><p className="sub">{heading[1]}</p></div>
                    <div className="date">📅 {today}</div>
                </div>

                {view === "dashboard" && (
                    <>
                        <div className="stats">
                            <div className="stat total"><div className="num">{total}</div><div className="lbl">Total Tasks</div></div>
                            <div className="stat done"><div className="num">{completed}</div><div className="lbl">Completed</div></div>
                            <div className="stat pend"><div className="num">{pending}</div><div className="lbl">Pending</div></div>
                        </div>
                        <div className="dash-grid">
                            <div className="card tip">
                                <h3>💡 Study Tip</h3>
                                <p>{TIPS[tip]}</p>
                                <button className="btn btn-light" onClick={() => setTip((tip + 1) % TIPS.length)}>New tip</button>
                            </div>
                            <div className="card">
                                <h3>Progress</h3>
                                {ring(true)}
                                <p className="sub" style={{ textAlign: "center" }}>{completed} of {total} done</p>
                            </div>
                        </div>
                        {addRow}{searchBox}
                        {renderTasks(visible.slice(-5).reverse())}
                    </>
                )}

                {view === "tasks" && (
                    <>
                        {addRow}{searchBox}
                        <div className="tabs">
                            {["all", "pending", "completed"].map((f) => (
                                <button key={f} className={"tab" + (filter === f ? " active" : "")}
                                    onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
                            ))}
                        </div>
                        {renderTasks(visible)}
                    </>
                )}

                {view === "analytics" && (
                    <>
                        <div className="card">
                            <h3>Completion rate</h3>
                            {ring(false)}
                            <p className="sub" style={{ textAlign: "center" }}>{completed} of {total} tasks completed</p>
                        </div>
                        <div className="card">
                            <h3>Tasks created (last 7 days)</h3>
                            <div className="bars">
                                {perDay.map((n, i) => (
                                    <div className="bar-col" key={i}>
                                        <span>{n}</span>
                                        <div className="bar" style={{ height: `${(n / maxDay) * 100}%` }} />
                                        <span>{days[i].toLocaleDateString("en-MY", { weekday: "short" })}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                )}

                {view === "profile" && (
                    <div className="card">
                        <div className="profile-head">
                            <Avatar url={preview || profile?.avatar_url} name={displayName} />
                            <div>
                                <strong>{displayName}</strong>
                                <div className="sub">{user.email}</div>
                            </div>
                        </div>
                        <h3>Username</h3>
                        <input className="field" value={nameInput} maxLength={20} placeholder="e.g. alief_murad"
                            onChange={(e) => setNameInput(e.target.value)} />
                        <p className="hint">3-20 letters, numbers or underscores. Must be unique.</p>
                        <h3>Profile picture</h3>
                        <input className="field" type="file" accept="image/png,image/jpeg,image/webp" onChange={pickFile} />
                        <p className="hint">PNG, JPG or WebP, max 2 MB.</p>
                        <button className="btn" onClick={saveProfile} disabled={busy}>Save profile</button>
                    </div>
                )}
            </main>
        </div>
    );
}