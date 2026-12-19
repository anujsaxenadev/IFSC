import { useState } from 'react';
import type { BankDetails } from '@ifsc/shared';
import type { LookupSource } from '../lib/repository';
import { bankDetailRows, formatBoolean } from '../lib/messages';

export interface BankDetailsCardProps {
  details: BankDetails;
  source: LookupSource;
}

export function BankDetailsCard({ details, source }: BankDetailsCardProps) {
  const [copied, setCopied] = useState(false);
  const rows = bankDetailRows(details);

  async function copyIfsc(): Promise<void> {
    try {
      await navigator.clipboard.writeText(details.ifsc);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article className="result-card" aria-labelledby="result-title">
      <header className="result-header">
        <div>
          <p className="result-eyebrow">Bank branch details</p>
          <h2 id="result-title" className="result-title">
            {details.bank || 'Bank'}
          </h2>
          <p className="result-subtitle">
            {[details.branch, details.city, details.state].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button type="button" className="copy-button" onClick={() => void copyIfsc()}>
          {copied ? 'Copied' : `Copy ${details.ifsc}`}
        </button>
      </header>

      <dl className="details-grid">
        <div className="detail-row detail-emphasis">
          <dt>IFSC</dt>
          <dd>{details.ifsc}</dd>
        </div>
        {rows.map((row) => (
          <div className="detail-row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>

      <footer className="result-footer">
        <ul className="badges" aria-label="Payment facilities">
          <li className={details.rtgs ? 'badge badge-on' : 'badge'}>
            RTGS: {formatBoolean(details.rtgs)}
          </li>
          <li className={details.neft ? 'badge badge-on' : 'badge'}>
            NEFT: {formatBoolean(details.neft)}
          </li>
          <li className={details.imps ? 'badge badge-on' : 'badge'}>
            IMPS: {formatBoolean(details.imps)}
          </li>
          <li className={details.upi ? 'badge badge-on' : 'badge'}>
            UPI: {formatBoolean(details.upi)}
          </li>
        </ul>
        <p className="source-note">
          Source: {source === 'gateway' ? 'IFSC gateway' : 'Razorpay IFSC API'}
        </p>
      </footer>
    </article>
  );
}
