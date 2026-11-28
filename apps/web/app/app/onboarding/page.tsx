import {requireUser} from "@/lib/auth/require-user";
import {WorkspaceForm} from "@/components/workspace/workspace-form";
export default async function OnboardingPage(){await requireUser();return <main className="auth-screen"><section className="auth-card"><div className="auth-brand"><span className="brand-mark">S</span> SINC CRM</div><div className="auth-eyebrow">WORKSPACE SETUP</div><h1>Create your workspace</h1><p className="auth-copy">Your workspace is isolated from other SINC CRM customers.</p><WorkspaceForm/></section></main>;}
