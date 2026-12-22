import { useMemo, useState } from "react";
import {
  merged,
  raised,
  reviewed,
  SAMPLE_DAY,
  SAMPLE_QUESTIONS,
  type SamplePr,
} from "./sample";

export default function App() {
  const [active, setActive] = useState(0);
  const turn = SAMPLE_QUESTIONS[active];
  const counts = useMemo(
    () => [
      { label: "Raised", value: raised.length },
      { label: "Reviewed", value: reviewed.length },
      { label: "Merged", value: merged.length },
    ],
    [],
  );

  return (
    <div className="page">
      <header className="top">
        <a className="brand" href="#top">
          PR Progress Agent
        </a>
        <nav>
          <a href="#demo">Demo</a>
          <a href="#how">How to use</a>
          <a href="#privacy">Privacy</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          <p className="eyebrow">Public demo · sample data only</p>
          <h1>See what you raised, reviewed, and merged.</h1>
          <p className="lede">
            A local GitHub report for the end of the day. Counts come from GitHub.
            A language model only writes the sentence. Tokens never leave the laptop.
          </p>
          <div className="hero-actions">
            <a className="button" href="#demo">
              Try the sample day
            </a>
            <a className="button ghost" href="#how">
              Run it locally
            </a>
          </div>
        </section>

        <section className="banner" role="note">
          This page uses fictional repositories. It cannot see private company
          pull requests, and it does not call Gemini or GitHub.
        </section>

        <section id="demo" className="section">
          <div className="section-head">
            <h2>Sample day · {SAMPLE_DAY}</h2>
            <p>One PHP repo, one backend, one React app, and one React Native app.</p>
          </div>

          <div className="counts">
            {counts.map((item) => (
              <article key={item.label} className="count">
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </article>
            ))}
          </div>

          <Bucket title="Raised" items={raised} />
          <Bucket title="Reviewed" items={reviewed} />
          <Bucket title="Merged" items={merged} />

          <div className="chat">
            <h3>Sample chat</h3>
            <p>
              On a laptop, the real chat asks Gemini which tool to run. This public
              demo uses saved answers so no API key is required.
            </p>
            <div className="chips">
              {SAMPLE_QUESTIONS.map((item, index) => (
                <button
                  key={item.question}
                  type="button"
                  className={index === active ? "chip on" : "chip"}
                  onClick={() => setActive(index)}
                >
                  {item.question}
                </button>
              ))}
            </div>
            <div className="bubble user">{turn.question}</div>
            <div className="bubble assistant">
              {turn.answer}
              <div className="meta">Tools: {turn.tool}. Sample data.</div>
            </div>
          </div>
        </section>

        <section id="how" className="section">
          <div className="section-head">
            <h2>How to use the real app</h2>
            <p>Clone the repo and run it on your own machine with your own tokens.</p>
          </div>
          <ol className="steps">
            <li>
              Install Node 20 or newer. Copy <code>.env.example</code> to{" "}
              <code>.env</code>.
            </li>
            <li>
              Create a GitHub token with Pull requests Read and Metadata Read.
              Leave Contents off. Put it in <code>GITHUB_TOKEN</code>.
            </li>
            <li>
              If you also need organization repos, add a second token as{" "}
              <code>GITHUB_WORK_TOKEN</code> and authorize SSO.
            </li>
            <li>
              Add a Gemini key as <code>GEMINI_API_KEY</code> if you want the chat.
            </li>
            <li>
              Run <code>npm install</code>, then <code>npm run today</code> for the
              report, or <code>npm run chat</code> for the local chat.
            </li>
          </ol>
          <pre className="code">{`npm install
npm run today
npm run today -- --since 2026-06-01
npm run chat`}</pre>
        </section>

        <section className="section grid-2">
          <article>
            <h2>What it counts</h2>
            <ul>
              <li>
                <strong>Raised:</strong> you created the pull request that day.
              </li>
              <li>
                <strong>Reviewed:</strong> you submitted a review on someone else’s
                pull request that day.
              </li>
              <li>
                <strong>Merged:</strong> a pull request you authored merged that
                day, even if you opened it earlier.
              </li>
            </ul>
          </article>
          <article id="privacy">
            <h2>What stays private</h2>
            <ul>
              <li>
                GitHub and Gemini keys stay in a gitignored <code>.env</code> file.
              </li>
              <li>The public demo never reads those keys.</li>
              <li>The program does not download diffs or source code.</li>
              <li>Use your own personal token if you clone this repo.</li>
            </ul>
          </article>
        </section>
      </main>

      <footer>
        Sample demo for recruiters. The live report and Gemini chat run only on the
        author’s machine.
      </footer>
    </div>
  );
}

function Bucket({ title, items }: { title: string; items: SamplePr[] }) {
  return (
    <section className="bucket">
      <h3>
        {title} · {items.length}
      </h3>
      <ul>
        {items.map((item) => (
          <li key={`${item.repo}-${item.number}`}>
            <div>
              <strong>{item.title}</strong>
              <span>
                {item.repo} #{item.number}
              </span>
            </div>
            <em>
              {item.stack} · {item.state}
            </em>
          </li>
        ))}
      </ul>
    </section>
  );
}
