import { useMemo } from 'react';
import { BankDetailsCard } from './components/BankDetailsCard';
import { SearchForm } from './components/SearchForm';
import { useIfscSearch } from './hooks/useIfscSearch';
import { createDefaultRepository, type IfscRepository } from './lib/repository';

const EXAMPLES = ['HDFC0000001', 'SBIN0000001', 'ICIC0000001'];

export interface AppProps {
  repository?: IfscRepository;
}

export function App({ repository }: AppProps) {
  const repo = useMemo(() => repository ?? createDefaultRepository(), [repository]);
  const { state, onChange, onSubmit, searchExample, clear } = useIfscSearch(repo);
  const { query, status, result, fieldError, errorMessage, recent } = state;

  const statusText =
    status === 'loading'
      ? 'Looking up bank details…'
      : status === 'success' && result
        ? `Showing details for ${result.data.ifsc}`
        : status === 'error'
          ? (errorMessage ?? 'Lookup failed')
          : '';

  return (
    <div className="page">
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="./" aria-label="IFSC Lookup home">
            <span className="brand-mark" aria-hidden="true">
              IF
            </span>
            <span>
              IFSC <strong>Lookup</strong>
            </span>
          </a>
          <span className="header-note">Indian bank branch directory</span>
        </div>
      </header>

      <main className="main" id="main">
        <section className="hero" aria-labelledby="page-title">
          <p className="eyebrow">Fast · Simple · Accessible</p>
          <h1 id="page-title">Find any bank branch by IFSC code</h1>
          <p className="lede">
            Enter an 11-character IFSC code to see the bank, branch address, MICR code and payment
            facilities. Results appear as soon as the code is complete.
          </p>

          <SearchForm
            query={query}
            status={status}
            fieldError={fieldError}
            onChange={onChange}
            onSubmit={onSubmit}
            onClear={clear}
          />

          <div className="quick-links">
            <span className="quick-label">Try:</span>
            {EXAMPLES.map((code) => (
              <button key={code} type="button" className="chip" onClick={() => searchExample(code)}>
                {code}
              </button>
            ))}
          </div>

          {recent.length > 0 ? (
            <div className="quick-links">
              <span className="quick-label">Recent:</span>
              {recent.map((code) => (
                <button
                  key={code}
                  type="button"
                  className="chip chip-muted"
                  onClick={() => searchExample(code)}
                >
                  {code}
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <p className="sr-only" role="status" aria-live="polite">
          {statusText}
        </p>

        <section className="output" aria-live="polite">
          {status === 'loading' ? (
            <div className="state-card loading-card" aria-busy="true">
              <span className="spinner" aria-hidden="true" />
              <p>Looking up bank details…</p>
            </div>
          ) : null}

          {status === 'error' && errorMessage ? (
            <div className="state-card error-card" role="alert">
              <h2>Could not load details</h2>
              <p>{errorMessage}</p>
            </div>
          ) : null}

          {status === 'success' && result ? (
            <BankDetailsCard details={result.data} source={result.source} />
          ) : null}

          {status === 'idle' && query.length < 11 ? (
            <div className="state-card empty-card">
              <h2>How it works</h2>
              <ol className="steps">
                <li>Type the IFSC code printed on your cheque book or passbook.</li>
                <li>The code is checked as you type. A valid code starts the search by itself.</li>
                <li>Read the branch details, or copy the IFSC code with one tap.</li>
              </ol>
            </div>
          ) : null}
        </section>
      </main>

      <footer className="site-footer">
        <p>
          Data from the public{' '}
          <a href="https://ifsc.razorpay.com/" rel="noreferrer" target="_blank">
            Razorpay IFSC API
          </a>
          . Works as a static site and falls back to the public API when the local gateway is not
          available.
        </p>
      </footer>
    </div>
  );
}
