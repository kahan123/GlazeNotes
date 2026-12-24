import { ArrowUpRight, Github, Linkedin, Mail } from 'lucide-react';

export const PORTFOLIO = 'https://kahan-sanghani.me';

/** Who built this, and where to find the rest. */
export default function Maker() {
  return (
    <section className="maker" id="about">
      <div className="panel">
        <img src="/maker.webp" alt="Kahan Sanghani" width="150" height="150" loading="lazy" />
        <div>
          <h2>Designed and built by Kahan Sanghani</h2>
          <p>Full stack developer from Rajkot, India. GlazeNotes runs on React, Express, PostgreSQL and Gemini.</p>
          <p className="row">
            <a className="btn" href={PORTFOLIO} target="_blank" rel="noreferrer">See my portfolio<ArrowUpRight size={16} /></a>
            <a className="btn soft" href="https://github.com/kahan123" target="_blank" rel="noreferrer"><Github size={16} />GitHub</a>
            <a className="btn soft" href="https://www.linkedin.com/in/kahan-sanghani-974388363/" target="_blank" rel="noreferrer"><Linkedin size={16} />LinkedIn</a>
            <a className="btn soft" href="mailto:krishsangghani@gmail.com"><Mail size={16} />Email</a>
          </p>
        </div>
      </div>
    </section>
  );
}

/** One quiet line for the screens inside the app. */
export const BuiltBy = () => <a className="built" href={PORTFOLIO} target="_blank" rel="noreferrer">Built by <b>Kahan Sanghani</b></a>;
