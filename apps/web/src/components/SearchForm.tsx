import type { FormEvent } from 'react';
import type { SearchStatus } from '../hooks/useIfscSearch';

export interface SearchFormProps {
  query: string;
  status: SearchStatus;
  fieldError: string | null;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
}

export function SearchForm({
  query,
  status,
  fieldError,
  onChange,
  onSubmit,
  onClear,
}: SearchFormProps) {
  const isLoading = status === 'loading';

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form className="search-form" onSubmit={handleSubmit} noValidate>
      <label className="search-label" htmlFor="ifsc-input">
        IFSC code
      </label>
      <div className="search-row">
        <div className="search-field">
          <input
            id="ifsc-input"
            name="ifsc"
            className="search-input"
            type="text"
            value={query}
            onChange={(event) => onChange(event.target.value)}
            placeholder="HDFC0000001"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={11}
            inputMode="text"
            aria-invalid={fieldError ? 'true' : 'false'}
            aria-describedby={fieldError ? 'ifsc-error ifsc-hint' : 'ifsc-hint'}
          />
          {query.length > 0 ? (
            <button
              type="button"
              className="icon-button"
              onClick={onClear}
              aria-label="Clear IFSC code"
            >
              ×
            </button>
          ) : null}
        </div>
        <button type="submit" className="primary-button" disabled={isLoading}>
          {isLoading ? 'Searching…' : 'Search'}
        </button>
      </div>
      <p id="ifsc-hint" className="hint">
        11 characters: 4 letters, a 0, then 6 letters or digits.
      </p>
      <p id="ifsc-error" className="field-error" role="alert">
        {fieldError ?? ''}
      </p>
    </form>
  );
}
