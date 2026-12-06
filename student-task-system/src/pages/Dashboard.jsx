import { useEffect, useState } from "react";
import { supabase } from "../supabase";

const APP_NAME = "FocusTime";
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
    ["dashboard", "home", "Dashboard"],
    ["tasks", "check", "My Tasks"],
    ["calendar", "calendar", "Calendar"],
    ["analytics", "chart", "Analytics"],
    ["profile", "user", "Profile"],
];

function Icon({ name, size = 18 }) {
    const shared = {
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 1.7,
        strokeLinecap: "round",
        strokeLinejoin: "round",
    };
    const shapes = {
        home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
        check: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="m7 12 3 3 7-7" /></>,
        calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></>,
        chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /></>,
        user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
        logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
        edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" /></>,
        trash: <><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
        search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
        bulb: <><path d="M9 18h6M10 22h4M8 14a7 7 0 1 1 8 0c-.8.6-1 1.2-1 2H9c0-.8-.2-1.4-1-2Z" /><path d="M12 2v1M4.9 4.9l.7.7M19.1 4.9l-.7.7" /></>,
        clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
        chevronLeft: <path d="m15 18-6-6 6-6" />,
        chevronRight: <path d="m9 18 6-6-6-6" />,
        download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
    };

    return (
        <svg className="line-icon" width={size} height={size} viewBox="0 0 24 24"
            aria-hidden="true" {...shared}>
            {shapes[name]}
        </svg>
    );
}

function Avatar({ url, name, small }) {
    return (
        <div className={"avatar" + (small ? " sm" : "")}>
            {url ? <img src={url} alt="" /> : name[0]?.toUpperCase()}
        </div>
    );
}

function dateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function escapeCalendarText(value) {
    return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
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
    const [tip, setTip] = useState(0);
    const [now, setNow] = useState(new Date());
    const [schedules, setSchedules] = useState({});
    const [scheduleOwner, setScheduleOwner] = useState(null);
    const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
    const [scheduleTaskId, setScheduleTaskId] = useState("");
    const [scheduleDate, setScheduleDate] = useState(() => dateKey(new Date()));
    const [scheduleTime, setScheduleTime] = useState("09:00");

    const [nameInput, setNameInput] = useState("");
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);

    const emailName = user.email.split("@")[0];
    const displayName = profile?.username || emailName;
    const total = tasks.length;
    const completed = tasks.filter((task) => task.completed).length;
    const pending = total - completed;
    const rate = total ? Math.round((completed / total) * 100) : 0;
    const today = now.toLocaleDateString("en-MY", {
        weekday: "long", day: "numeric", month: "long", year: "numeric",
    });
    const currentTime = now.toLocaleTimeString("en-MY", {
        hour: "numeric", minute: "2-digit", second: "2-digit",
    });

    const loadTasks = async () => {
        const { data, error } = await supabase.from("tasks").select("*")
            .order("created_at", { ascending: true });
        if (error) {
            alert("Unable to load tasks.");
            return [];
        }
        setTasks(data);
        return data;
    };
    const loadProfile = async () => {
        const { data } = await supabase.from("profiles").select("*").maybeSingle();
        setProfile(data);
        setNameInput(data?.username || "");
    };
    useEffect(() => {
        let cancelled = false;
        const loadInitialData = async () => {
            const [taskResult, profileResult] = await Promise.all([
                supabase.from("tasks").select("*").order("created_at", { ascending: true }),
                supabase.from("profiles").select("*").maybeSingle(),
            ]);
            if (cancelled) return;
            if (taskResult.error) {
                alert("Unable to load tasks.");
            } else {
                setTasks(taskResult.data);
            }
            setProfile(profileResult.data);
            setNameInput(profileResult.data?.username || "");
        };
        loadInitialData();
        return () => { cancelled = true; };
    }, [user.id]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        let active = true;
        Promise.resolve().then(() => {
            if (!active) return;
            try {
                const saved = window.localStorage.getItem(`focustime:schedules:${user.id}`);
                setSchedules(saved ? JSON.parse(saved) : {});
            } catch (error) {
                console.error("Unable to load saved task schedules.", error);
                setSchedules({});
                alert("Unable to load saved task schedules from this browser.");
            }
            setScheduleOwner(user.id);
        });
        return () => { active = false; };
    }, [user.id]);

    useEffect(() => {
        if (scheduleOwner !== user.id) return;
        try {
            window.localStorage.setItem(`focustime:schedules:${user.id}`, JSON.stringify(schedules));
        } catch (error) {
            console.error("Unable to save task schedules.", error);
            alert("Unable to save task schedules in this browser.");
        }
    }, [schedules, scheduleOwner, user.id]);

    const callFunction = async (fn, body) => {
        setBusy(true);
        const { data, error } = await supabase.functions.invoke(fn, { body });
        setBusy(false);
        if (error) {
            let detail = error.message;
            try {
                const response = await error.context.json();
                detail = response.error || response.message || JSON.stringify(response);
            } catch {
                // Use the function error message when the response has no JSON body.
            }
            alert("Error: " + detail);
            return null;
        }
        return data;
    };

    const addTask = async () => {
        if (!title.trim()) return;
        if (await callFunction("create-task", { title })) {
            setTitle("");
            loadTasks();
        }
    };
    const toggleTask = async (taskId) => {
        if (await callFunction("toggle-task", { taskId })) loadTasks();
    };
    const deleteTask = async (taskId) => {
        if (!window.confirm("Delete this task?")) return;
        if (await callFunction("delete-task", { taskId })) {
            setSchedules((current) => {
                const next = { ...current };
                delete next[taskId];
                return next;
            });
            loadTasks();
        }
    };
    const saveEdit = async (taskId) => {
        if (await callFunction("edit-task", { taskId, title: editTitle })) {
            setEditingId(null);
            await loadTasks();
            return true;
        }
        return false;
    };

    const pickFile = (event) => {
        const selectedFile = event.target.files[0];
        if (!selectedFile) return;
        if (!["image/png", "image/jpeg", "image/webp"].includes(selectedFile.type)) return alert("Please choose a PNG, JPG or WebP image.");
        if (selectedFile.size > 2 * 1024 * 1024) return alert("Image must be 2 MB or smaller.");
        setFile(selectedFile);
        setPreview(URL.createObjectURL(selectedFile));
    };
    const saveProfile = async () => {
        const formData = new FormData();
        if (nameInput.trim() && nameInput.trim() !== profile?.username) formData.append("username", nameInput.trim());
        if (file) formData.append("avatar", file);
        if ([...formData.keys()].length === 0) return alert("Nothing to save yet.");
        if (await callFunction("update-profile", formData)) {
            setFile(null);
            setPreview(null);
            await loadProfile();
            alert("Profile saved!");
        }
    };

    const scheduleTask = (event) => {
        event.preventDefault();
        if (!scheduleTaskId || !scheduleDate || !scheduleTime) return;
        setSchedules((current) => ({
            ...current,
            [scheduleTaskId]: { date: scheduleDate, time: scheduleTime },
        }));
        setSelectedDate(scheduleDate);
        setCalendarMonth(new Date(`${scheduleDate}T00:00:00`));
    };

    const removeSchedule = (taskId) => {
        setSchedules((current) => {
            const next = { ...current };
            delete next[taskId];
            return next;
        });
    };

    const exportCalendar = () => {
        const events = tasks.filter((task) => schedules[task.id]);
        if (!events.length) {
            alert("Schedule a task before exporting your calendar.");
            return;
        }
        const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FocusTime//Task Calendar//EN"];
        events.forEach((task) => {
            const { date, time } = schedules[task.id];
            const start = `${date.replace(/-/g, "")}T${time.replace(":", "")}00`;
            const startDate = new Date(`${date}T${time}:00`);
            startDate.setMinutes(startDate.getMinutes() + 30);
            const end = `${dateKey(startDate).replace(/-/g, "")}T${String(startDate.getHours()).padStart(2, "0")}${String(startDate.getMinutes()).padStart(2, "0")}00`;
            lines.push(
                "BEGIN:VEVENT",
                `UID:${task.id}@focustime`,
                `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
                `DTSTART:${start}`,
                `DTEND:${end}`,
                `SUMMARY:${escapeCalendarText(task.title)}`,
                "END:VEVENT",
            );
        });
        lines.push("END:VCALENDAR");
        const fileUrl = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = fileUrl;
        link.download = "focustime-calendar.ics";
        link.click();
        URL.revokeObjectURL(fileUrl);
    };

    const visible = tasks.filter((task) =>
        task.title.toLowerCase().includes(q.toLowerCase()) &&
        (view !== "tasks" || filter === "all" || (filter === "completed") === task.completed));

    const renderTasks = (list) => list.length === 0 ? (
        <div className="empty">{q ? "No tasks match your search." : "No tasks yet. Add your first one!"}</div>
    ) : list.map((task) => (
        <div key={task.id} className={"task" + (task.completed ? " done" : "")}>
            <input type="checkbox" checked={task.completed} disabled={busy} onChange={() => toggleTask(task.id)} />
            {editingId === task.id ? (
                <>
                    <input className="field" value={editTitle} onChange={(event) => setEditTitle(event.target.value)}
                        onKeyDown={(event) => event.key === "Enter" && saveEdit(task.id)} />
                    <button className="btn" onClick={() => saveEdit(task.id)}>Save</button>
                    <button className="btn btn-light" onClick={() => setEditingId(null)}>Cancel</button>
                    {!task.completed && (
                        <button className="btn btn-light task-calendar-action"
                            onClick={() => addEditedTaskToCalendar(task)}>
                            <Icon name="calendar" size={16} /> Add to calendar
                        </button>
                    )}
                </>
            ) : (
                <>
                    <span className="t-title">{task.title}</span>
                    {schedules[task.id] && (
                        <span className="task-schedule">
                            <Icon name="calendar" size={14} /> {schedules[task.id].date} · {schedules[task.id].time}
                        </span>
                    )}
                    <span className={"badge " + (task.completed ? "done" : "pend")}>
                        {task.completed ? "COMPLETED" : "PENDING"}
                    </span>
                    <button className="icon-btn" title="Edit task" aria-label="Edit task"
                        onClick={() => { setEditingId(task.id); setEditTitle(task.title); }}><Icon name="edit" /></button>
                    <button className="icon-btn" title="Delete task" aria-label="Delete task"
                        onClick={() => deleteTask(task.id)}><Icon name="trash" /></button>
                </>
            )}
        </div>
    ));

    const taskToolbar = (
        <div className="task-toolbar">
            <input className="field" placeholder="Enter a new task..." value={title}
                onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addTask()} />
            <button className="btn" onClick={addTask} disabled={busy}>+ ADD TASK</button>
            <div className="search-wrap">
                <Icon name="search" />
                <input className="field search" placeholder="Search tasks..." value={q}
                    onChange={(event) => setQ(event.target.value)} />
            </div>
        </div>
    );
    const ring = (small) => (
        <div className={"ring" + (small ? " sm" : "")}
            style={{
                background: total
                    ? `conic-gradient(var(--green) 0deg ${rate * 3.6}deg, var(--amber) ${rate * 3.6}deg 360deg)`
                    : "#232846",
            }}>
            <div>{rate}%</div>
        </div>
    );

    const days = [...Array(7)].map((_, index) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - index));
        return date;
    });
    const perDay = days.map((date) => tasks.filter((task) =>
        new Date(task.created_at).toDateString() === date.toDateString()).length);
    const maxDay = Math.max(1, ...perDay);
    const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const calendarStart = new Date(monthStart);
    calendarStart.setDate(monthStart.getDate() - monthStart.getDay());
    const calendarDays = [...Array(42)].map((_, index) => {
        const date = new Date(calendarStart);
        date.setDate(calendarStart.getDate() + index);
        return date;
    });
    const selectedDayTasks = tasks
        .filter((task) => schedules[task.id]?.date === selectedDate)
        .sort((a, b) => schedules[a.id].time.localeCompare(schedules[b.id].time));
    const scheduledTasks = tasks
        .filter((task) => schedules[task.id])
        .sort((a, b) => {
            const first = schedules[a.id];
            const second = schedules[b.id];
            return `${first.date}T${first.time}`.localeCompare(`${second.date}T${second.time}`);
        });
    const scheduledCount = scheduledTasks.length;
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const scheduledThisWeek = tasks.filter((task) => {
        const scheduledDate = schedules[task.id]?.date;
        return scheduledDate && scheduledDate >= dateKey(weekStart) && scheduledDate < dateKey(weekEnd);
    }).length;
    const nextScheduledTask = tasks
        .filter((task) => !task.completed && schedules[task.id])
        .filter((task) => new Date(`${schedules[task.id].date}T${schedules[task.id].time}:00`) >= now)
        .sort((a, b) => {
            const first = schedules[a.id];
            const second = schedules[b.id];
            return `${first.date}T${first.time}`.localeCompare(`${second.date}T${second.time}`);
        })[0];

    const openCalendar = (date) => {
        if (date) {
            setSelectedDate(date);
            setCalendarMonth(new Date(`${date}T00:00:00`));
        }
        setView("calendar");
    };
    const addEditedTaskToCalendar = async (task) => {
        if (editTitle.trim() !== task.title && !(await saveEdit(task.id))) return;
        setEditingId(null);
        const scheduled = schedules[task.id];
        const date = scheduled?.date || dateKey(now);
        setScheduleTaskId(task.id);
        setScheduleDate(date);
        setScheduleTime(scheduled?.time || "09:00");
        openCalendar(date);
    };

    const heading = {
        dashboard: [`Hi, ${displayName}`, "Manage your tasks efficiently"],
        tasks: ["My Tasks", "All your tasks in one place"],
        calendar: ["Calendar", "Plan your study time and upcoming tasks"],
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
                        <Icon name={icon} /><span>{label}</span>
                    </button>
                ))}
                <div className="spacer" />
                <button className="nav-btn" onClick={() => supabase.auth.signOut()}>
                    <Icon name="logout" /><span>Logout</span>
                </button>
            </nav>

            <main className="main">
                <div className="top">
                    <div><h1>{heading[0]}</h1><p className="sub">{heading[1]}</p></div>
                    <button className="date date-button" onClick={() => setView("calendar")} aria-label="Open calendar">
                        <span><Icon name="calendar" />{today}</span>
                        <span className="clock-line"><Icon name="clock" />{currentTime}</span>
                    </button>
                </div>

                {view === "dashboard" && (
                    <>
                        <div className="stats">
                            <div className="stat total"><div className="num">{total}</div><div className="lbl">Total Tasks</div></div>
                            <div className="stat done"><div className="num">{completed}</div><div className="lbl">Completed</div></div>
                            <div className="stat pend"><div className="num">{pending}</div><div className="lbl">Pending</div></div>
                        </div>
                        <div className="dash-grid">
                            <div className="card progress-card">
                                <h3>Progress</h3>
                                <div className="progress-overview">
                                    {ring(true)}
                                    <div className="progress-copy">
                                        <strong>{pending} {pending === 1 ? "task" : "tasks"} left</strong>
                                        <p className="sub">{completed} of {total} completed</p>
                                        <div className="progress-track" role="progressbar"
                                            aria-label="Task completion" aria-valuenow={rate} aria-valuemin="0" aria-valuemax="100">
                                            <span style={{ width: `${rate}%` }} />
                                        </div>
                                        <div className="progress-legend">
                                            <span><i className="legend-dot total" />Total <strong>{total}</strong></span>
                                            <span><i className="legend-dot completed" />Completed <strong>{completed}</strong></span>
                                            <span><i className="legend-dot pending" />Pending <strong>{pending}</strong></span>
                                        </div>
                                    </div>
                                </div>
                                <div className="progress-planning">
                                    <button className="next-scheduled" onClick={() => openCalendar(nextScheduledTask && schedules[nextScheduledTask.id].date)}>
                                        <span className="progress-label">UP NEXT</span>
                                        <strong>{nextScheduledTask?.title || "Nothing scheduled yet"}</strong>
                                        {nextScheduledTask && (
                                            <span className="next-scheduled-time">
                                                {new Date(`${schedules[nextScheduledTask.id].date}T00:00:00`).toLocaleDateString("en-MY", {
                                                    weekday: "short", day: "numeric", month: "short",
                                                })} · {schedules[nextScheduledTask.id].time}
                                            </span>
                                        )}
                                    </button>
                                    <button className="week-scheduled" onClick={() => openCalendar()}>
                                        <Icon name="calendar" />
                                        <span><strong>{scheduledThisWeek}</strong> scheduled this week</span>
                                    </button>
                                </div>
                                <div className="scheduled-task-list">
                                    <div className="scheduled-task-list-heading">
                                        <strong>Calendar tasks</strong>
                                        <button onClick={() => openCalendar()}>View calendar</button>
                                    </div>
                                    <div className="scheduled-task-items">
                                        {scheduledTasks.length ? scheduledTasks.map((task) => (
                                            <button className="scheduled-task-item" key={task.id}
                                                onClick={() => openCalendar(schedules[task.id].date)}>
                                                <span className="scheduled-task-name">{task.title}</span>
                                                <span className="scheduled-task-date">
                                                    {new Date(`${schedules[task.id].date}T00:00:00`).toLocaleDateString("en-MY", {
                                                        day: "numeric", month: "short",
                                                    })} · {schedules[task.id].time}
                                                </span>
                                            </button>
                                        )) : <p className="scheduled-empty">No tasks added to the calendar yet.</p>}
                                    </div>
                                </div>
                            </div>
                            <div className="card dashboard-calendar">
                                <div className="calendar-heading">
                                    <h3>Calendar</h3>
                                    <div className="calendar-controls">
                                        <button className="icon-btn" aria-label="Previous month"
                                            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                                            <Icon name="chevronLeft" size={16} />
                                        </button>
                                        <button className="icon-btn" aria-label="Next month"
                                            onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                                            <Icon name="chevronRight" size={16} />
                                        </button>
                                    </div>
                                </div>
                                <button className="calendar-month-label" onClick={() => setView("calendar")}>
                                    {calendarMonth.toLocaleDateString("en-MY", { month: "long", year: "numeric" })}
                                    <span>Open full calendar</span>
                                </button>
                                <div className="calendar-grid calendar-weekdays">
                                    {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
                                        <span key={`${day}-${index}`}>{day}</span>
                                    ))}
                                </div>
                                <div className="calendar-grid mini-calendar-grid">
                                    {calendarDays.map((date) => {
                                        const key = dateKey(date);
                                        const hasTasks = tasks.some((task) => schedules[task.id]?.date === key);
                                        const classes = ["calendar-day", "mini-calendar-day"];
                                        if (hasTasks) classes.push("has-schedule");
                                        if (date.getMonth() !== calendarMonth.getMonth()) classes.push("outside");
                                        if (key === selectedDate) classes.push("selected");
                                        if (key === dateKey(now)) classes.push("today");
                                        return (
                                            <button key={key} className={classes.join(" ")} aria-label={date.toLocaleDateString("en-MY")}
                                                onClick={() => {
                                                    setSelectedDate(key);
                                                    setView("calendar");
                                                }}>
                                                <span>{date.getDate()}</span>
                                                {hasTasks && <span className="calendar-dot" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                        <div className="card tip">
                            <h3><Icon name="bulb" /> Study Tip</h3>
                            <p>{TIPS[tip]}</p>
                            <button className="btn btn-light" onClick={() => setTip((tip + 1) % TIPS.length)}>New tip</button>
                        </div>
                        {taskToolbar}
                        {renderTasks(visible.slice(-5).reverse())}
                    </>
                )}

                {view === "tasks" && (
                    <>
                        {taskToolbar}
                        <div className="tabs">
                            {["all", "pending", "completed"].map((item) => (
                                <button key={item} className={"tab" + (filter === item ? " active" : "")}
                                    onClick={() => setFilter(item)}>{item[0].toUpperCase() + item.slice(1)}</button>
                            ))}
                        </div>
                        {renderTasks(visible)}
                    </>
                )}

                {view === "calendar" && (
                    <section className="calendar-layout">
                        <div className="card calendar-card">
                            <div className="calendar-heading">
                                <h2>{calendarMonth.toLocaleDateString("en-MY", { month: "long", year: "numeric" })}</h2>
                                <div className="calendar-controls">
                                    <button className="icon-btn" aria-label="Previous month"
                                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}>
                                        <Icon name="chevronLeft" />
                                    </button>
                                    <button className="btn btn-light" onClick={() => {
                                        const current = new Date();
                                        setCalendarMonth(new Date(current.getFullYear(), current.getMonth(), 1));
                                        setSelectedDate(dateKey(current));
                                    }}>Today</button>
                                    <button className="icon-btn" aria-label="Next month"
                                        onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}>
                                        <Icon name="chevronRight" />
                                    </button>
                                </div>
                            </div>
                            <div className="calendar-grid calendar-weekdays">
                                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day}>{day}</span>)}
                            </div>
                            <div className="calendar-grid">
                                {calendarDays.map((date) => {
                                    const key = dateKey(date);
                                    const hasTasks = tasks.some((task) => schedules[task.id]?.date === key);
                                    const classes = ["calendar-day"];
                                    if (hasTasks) classes.push("has-schedule");
                                    if (date.getMonth() !== calendarMonth.getMonth()) classes.push("outside");
                                    if (key === selectedDate) classes.push("selected");
                                    if (key === dateKey(now)) classes.push("today");
                                    return (
                                        <button key={key} className={classes.join(" ")} onClick={() => setSelectedDate(key)}>
                                            <span>{date.getDate()}</span>
                                            {hasTasks && <span className="calendar-dot" aria-label="Scheduled tasks" />}
                                        </button>
                                    );
                                })}
                            </div>
                            <p className="calendar-note">{scheduledCount} task{scheduledCount === 1 ? "" : "s"} scheduled</p>
                        </div>
                        <div className="calendar-details">
                            <div className="card schedule-card">
                                <h3>Schedule a task</h3>
                                <p className="sub">Create tasks in My Tasks first, then choose one to add to your calendar.</p>
                                <form onSubmit={scheduleTask}>
                                    <label htmlFor="schedule-task">Task</label>
                                    <select id="schedule-task" className="field" value={scheduleTaskId}
                                        onChange={(event) => setScheduleTaskId(event.target.value)} required>
                                        <option value="">Choose a task</option>
                                        {tasks.filter((task) => !task.completed).map((task) => (
                                            <option key={task.id} value={task.id}>{task.title}</option>
                                        ))}
                                    </select>
                                    <label htmlFor="schedule-date">Date</label>
                                    <input id="schedule-date" className="field" type="date" value={scheduleDate}
                                        onChange={(event) => setScheduleDate(event.target.value)} required />
                                    <label htmlFor="schedule-time">Time</label>
                                    <input id="schedule-time" className="field" type="time" value={scheduleTime}
                                        onChange={(event) => setScheduleTime(event.target.value)} required />
                                    <button className="btn" type="submit" disabled={!tasks.some((task) => !task.completed)}>
                                        Add to calendar
                                    </button>
                                </form>
                            </div>
                            <div className="card agenda-card">
                                <div className="agenda-heading">
                                    <h3>{new Date(`${selectedDate}T00:00:00`).toLocaleDateString("en-MY", {
                                        weekday: "long", day: "numeric", month: "long",
                                    })}</h3>
                                    {scheduledCount > 0 && (
                                        <button className="icon-btn" title="Export calendar" aria-label="Export calendar"
                                            onClick={exportCalendar}><Icon name="download" /></button>
                                    )}
                                </div>
                                {selectedDayTasks.length ? selectedDayTasks.map((task) => (
                                    <div className="agenda-task" key={task.id}>
                                        <span className="agenda-time">{schedules[task.id].time}</span>
                                        <span>{task.title}</span>
                                        <button className="icon-btn" title="Remove from calendar" aria-label={`Remove ${task.title} from calendar`}
                                            onClick={() => removeSchedule(task.id)}><Icon name="trash" size={16} /></button>
                                    </div>
                                )) : <p className="empty">No tasks scheduled for this day.</p>}
                            </div>
                        </div>
                    </section>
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
                                {perDay.map((count, index) => (
                                    <div className="bar-col" key={index}>
                                        <span>{count}</span>
                                        <div className="bar" style={{ height: `${(count / maxDay) * 100}%` }} />
                                        <span>{days[index].toLocaleDateString("en-MY", { weekday: "short" })}</span>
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
                            onChange={(event) => setNameInput(event.target.value)} />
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
