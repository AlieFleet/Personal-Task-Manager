import { useState } from "react";
import { supabase } from "../supabase";

export default function Login() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);

    const login = async () => {
        setBusy(true);
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) alert(error.message);
        setBusy(false);
    };

    const register = async () => {
        setBusy(true);
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) alert(error.message);
        setBusy(false);
    };

    return (
        <div className="auth-wrap">
            <div className="auth-card">
                <h1>FocusTime</h1>
                <p>Log in or create an account to manage your tasks.</p>
                <input className="field" type="email" placeholder="Email"
                    value={email} onChange={(e) => setEmail(e.target.value)} />
                <input className="field" type="password" placeholder="Password (min 6 characters)"
                    value={password} onChange={(e) => setPassword(e.target.value)} />
                <div className="auth-actions">
                    <button className="btn" onClick={login} disabled={busy}>Login</button>
                    <button className="btn btn-light" onClick={register} disabled={busy}>Register</button>
                </div>
            </div>
        </div>
    );
}