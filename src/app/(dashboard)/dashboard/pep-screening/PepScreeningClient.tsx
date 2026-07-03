'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import s from './PepScreening.module.css';
import { PepScreeningResultView } from './PepScreeningResult';

/* ─── Countries list ──────────────────────────────────────── */
const COUNTRIES = [
  'Afghanistan','Albania','Algeria','Andorra','Angola','Argentina','Armenia',
  'Australia','Austria','Azerbaijan','Bahamas','Bahrain','Bangladesh','Belarus',
  'Belgium','Belize','Benin','Bhutan','Bolivia','Bosnia and Herzegovina',
  'Botswana','Brazil','Brunei','Bulgaria','Burkina Faso','Burundi','Cambodia',
  'Cameroon','Canada','Chad','Chile','China','Colombia','Congo (DRC)',
  'Costa Rica','Croatia','Cuba','Cyprus','Czech Republic','Denmark','Ecuador',
  'Egypt','El Salvador','Ethiopia','Finland','France','Gabon','Georgia',
  'Germany','Ghana','Greece','Guatemala','Haiti','Honduras','Hungary','Iceland',
  'India','Indonesia','Iran','Iraq','Ireland','Israel','Italy','Jamaica','Japan',
  'Jordan','Kazakhstan','Kenya','Kosovo','Kuwait','Kyrgyzstan','Laos','Latvia',
  'Lebanon','Libya','Liechtenstein','Lithuania','Luxembourg','Malaysia','Maldives',
  'Mali','Malta','Mauritius','Mexico','Moldova','Monaco','Mongolia','Montenegro',
  'Morocco','Mozambique','Myanmar','Namibia','Nepal','Netherlands','New Zealand',
  'Nicaragua','Nigeria','North Korea','North Macedonia','Norway','Oman',
  'Pakistan','Palestine','Panama','Paraguay','Peru','Philippines','Poland',
  'Portugal','Qatar','Romania','Russia','Rwanda','Saudi Arabia','Senegal',
  'Serbia','Singapore','Slovakia','Slovenia','Somalia','South Africa',
  'South Korea','South Sudan','Spain','Sri Lanka','Sudan','Sweden','Switzerland',
  'Syria','Taiwan','Tajikistan','Tanzania','Thailand','Tunisia','Turkey',
  'Turkmenistan','Uganda','Ukraine','United Arab Emirates','United Kingdom',
  'United States','Uruguay','Uzbekistan','Venezuela','Vietnam','Yemen','Zambia',
  'Zimbabwe',
].sort();

/* ─── Field definitions ──────────────────────────────────── */
interface FormValues {
  type_name: string;
  c_id: string;
  name: string;
  alias: string;
  country: string;
  date_of_birth: string;
  address: string;
  pan: string;
  gender: string;
  phone_number: string;
  email: string;
}

const INITIAL: FormValues = {
  type_name: '',
  c_id: '',
  name: '',
  alias: '',
  country: '',
  date_of_birth: '',
  address: '',
  pan: '',
  gender: '',
  phone_number: '',
  email: '',
};

type Errors = Partial<Record<keyof FormValues, string>>;

/* ─── Validators ─────────────────────────────────────────── */
function validateForm(values: FormValues, isOrg: boolean): Errors {
  const errs: Errors = {};
  if (!values.type_name)  errs.type_name = 'Type is required.';
  if (!values.c_id.trim()) errs.c_id = 'Customer ID is required.';
  if (!values.name.trim()) errs.name = isOrg ? 'Organisation Name is required.' : 'Full Name is required.';
  if (!values.alias.trim()) errs.alias = 'Alias is required.';
  if (!values.country)     errs.country = 'Country is required.';
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errs.email = 'Enter a valid email address.';
  }
  return errs;
}

/* ─── Country dropdown ───────────────────────────────────── */
function CountrySelect({
  value,
  onChange,
  hasError,
}: {
  value: string;
  onChange: (v: string) => void;
  hasError: boolean;
}) {
  const [open, setOpen]     = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef             = useRef<HTMLDivElement>(null);
  const searchRef           = useRef<HTMLInputElement>(null);

  const filtered = COUNTRIES.filter(c =>
    c.toLowerCase().includes(search.toLowerCase())
  );

  /* Close on outside click */
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const select = (country: string) => {
    onChange(country);
    setOpen(false);
    setSearch('');
  };

  const openDropdown = () => {
    setOpen(true);
    setTimeout(() => searchRef.current?.focus(), 30);
  };

  return (
    <div className={s.countryWrapper} ref={wrapRef}>
      <button
        type="button"
        className={`${s.countryTrigger}${hasError ? ' ' + s.hasError : ''}`}
        onClick={openDropdown}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {value
          ? <span>{value}</span>
          : <span className={s.countryTriggerPlaceholder}>Select a country…</span>
        }
        <span className={`${s.countryTriggerArrow}${open ? ' ' + s.countryTriggerArrowOpen : ''}`}>▾</span>
      </button>

      {open && (
        <div className={s.countryDropdown} role="listbox">
          <input
            ref={searchRef}
            className={s.countrySearch}
            type="text"
            placeholder="Type to filter…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <div className={s.countryList}>
            {filtered.length === 0 ? (
              <div className={s.countryEmpty}>No countries match "{search}"</div>
            ) : (
              filtered.map(country => (
                <div
                  key={country}
                  className={`${s.countryOption}${value === country ? ' ' + s.countryOptionActive : ''}`}
                  onClick={() => select(country)}
                  role="option"
                  aria-selected={value === country}
                >
                  {country}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Main component ─────────────────────────────────────── */
export default function PepScreeningClient() {
  const [values,  setValues]  = useState<FormValues>(INITIAL);
  const [errors,  setErrors]  = useState<Errors>({});
  const [loading,   setLoading]   = useState(false);
  const [result,    setResult]    = useState<import('@/lib/prescreening/types').PepScreeningResult | null>(null);
  const [apiError,  setApiError]  = useState<string | null>(null);

  /* Hide the site footer, match dashboard bg */
  useEffect(() => {
    const f = document.querySelector<HTMLElement>('body > footer');
    if (f) f.style.display = 'none';
    document.body.style.background = '#f8f9fa';
    return () => {
      if (f) f.style.display = '';
      document.body.style.background = '';
    };
  }, []);

  const isOrg = values.type_name === 'Organisation';
  const nameLabel = isOrg ? 'Organisation Name' : 'Full Name';

  /* ── Field change handlers ── */
  const set = (field: keyof FormValues) => (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    let val = e.target.value;
    if (field === 'pan') val = val.toUpperCase();
    setValues(prev => ({ ...prev, [field]: val }));
    /* Clear the error for this field as soon as user edits it */
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }));
  };

  const setCountry = (v: string) => {
    setValues(prev => ({ ...prev, country: v }));
    if (errors.country) setErrors(prev => ({ ...prev, country: undefined }));
  };

  /* When type changes to Organisation, clear DOB and gender */
  const setType = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const v = e.target.value;
    setValues(prev => ({
      ...prev,
      type_name: v,
      ...(v === 'Organisation' ? { date_of_birth: '', gender: '' } : {}),
    }));
    if (errors.type_name) setErrors(prev => ({ ...prev, type_name: undefined }));
  };

  /* ── Submit ── */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateForm(values, isOrg);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    setApiError(null);

    try {
      const res = await fetch('/api/pep-screening', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type:        values.type_name,
          customerId:  values.c_id.trim(),
          fullName:    values.name.trim(),
          alias:       values.alias.trim(),
          country:     values.country,
          dateOfBirth: values.date_of_birth || undefined,
          gender:      values.gender       || undefined,
          address:     values.address.trim() || undefined,
          pan:         values.pan.trim()    || undefined,
          phoneNumber: values.phone_number.trim() || undefined,
          email:       values.email.trim()  || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Screening failed. Please try again.' }));
        setApiError((err as { error?: string }).error ?? 'Screening failed. Please try again.');
        return;
      }

      const screeningResult = await res.json();
      setResult(screeningResult);
    } catch {
      setApiError('Network error — please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setValues(INITIAL);
    setErrors({});
    setResult(null);
    setApiError(null);
    setLoading(false);
  };

  /* ── Helpers ── */
  const inputCls = (field: keyof FormValues) =>
    `${s.fieldInput}${errors[field] ? ' ' + s.hasError : ''}`;
  const selectCls = (field: keyof FormValues) =>
    `${s.fieldSelect}${errors[field] ? ' ' + s.hasError : ''}`;

  /* ─────────────────────────────────────────────────────────── */
  return (
    <div className={s.pepPage}>

      {/* ── Breadcrumb ── */}
      <nav className={s.breadcrumb} aria-label="Breadcrumb">
        <Link href="/dashboard" className={s.breadcrumbLink}>Dashboard</Link>
        <span className={s.breadcrumbSep}>›</span>
        <span className={s.breadcrumbCurrent}>PEP Screening</span>
      </nav>

      {/* ── Top bar ── */}
      <div className={s.topBar}>
        <div className={s.topBarLeft}>
          <h1 className={s.pageTitle}>
            <span className={s.pageTitleIcon}>👤</span>
            PEP Screening
          </h1>
          <p className={s.pageSubtitle}>
            Identify Politically Exposed Persons across 1,000+ government and regulatory sources,
            covering all PEP levels including relatives, associates, and RBI / SEBI / PMLA workflows.
          </p>
        </div>
        <div className={s.topBarRight}>
          <div className={s.statsRow}>
            <span className={s.statChip}>
              <span className={s.statChipDot} />
              1,000+ Global Sources
            </span>
            <span className={s.statChip}>
              <span className={s.statChipDot} />
              Real-time Matching
            </span>
          </div>
          <div className={s.statsRow}>
            <span className={s.statChip}>
              <span className={s.statChipDot} />
              PMLA · SEBI · RBI Compliant
            </span>
            <span className={s.statChip}>
              <span className={s.statChipDot} />
              All PEP Levels
            </span>
          </div>
        </div>
      </div>

      {/* ── Main content ── */}
      <div className={s.mainContent}>

        {/* ── API ERROR ── */}
        {apiError && !result && (
          <div className={s.errorCard} role="alert">
            <p className={s.errorTitle}>Screening failed</p>
            <p className={s.errorMsg}>{apiError}</p>
            <button className={s.retryBtn} onClick={() => setApiError(null)}>Try Again</button>
          </div>
        )}

        {/* ── RESULT VIEW (shown below the form when result is available) ── */}
        {result && (
          <PepScreeningResultView result={result} onReset={handleReset} />
        )}

        {/* ── FORM (always shown unless we have a result) ── */}
        {!result && (
        <form className={s.formCard} onSubmit={handleSubmit} noValidate>

          {/* ════ SECTION 1 — Required details ════ */}
          <div className={s.sectionHeader}>
            <span className={`${s.sectionDot} ${s.sectionDotRequired}`} aria-hidden="true" />
            <h2 className={s.sectionTitle}>Required Details</h2>
            <span className={s.sectionBadge}>Mandatory</span>
          </div>

          <div className={s.sectionBody}>
            <div className={s.fieldGrid}>

              {/* Type */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="type_name">
                  Type <span className={s.required}>*</span>
                </label>
                <select
                  id="type_name"
                  className={selectCls('type_name')}
                  value={values.type_name}
                  onChange={setType}
                >
                  <option value="">— Select type —</option>
                  <option value="Individual">Individual</option>
                  <option value="Organisation">Organisation</option>
                </select>
                {errors.type_name && <span className={s.errorMsg}>{errors.type_name}</span>}
              </div>

              {/* Customer ID */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="c_id">
                  Customer ID <span className={s.required}>*</span>
                </label>
                <input
                  id="c_id"
                  type="text"
                  className={inputCls('c_id')}
                  placeholder="e.g. CUS-00123"
                  value={values.c_id}
                  onChange={set('c_id')}
                  autoComplete="off"
                />
                {errors.c_id && <span className={s.errorMsg}>{errors.c_id}</span>}
              </div>

              {/* Name — label changes with type */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="name">
                  {nameLabel} <span className={s.required}>*</span>
                </label>
                <input
                  id="name"
                  type="text"
                  className={inputCls('name')}
                  placeholder={isOrg ? 'e.g. Acme Corporation Ltd.' : 'e.g. John Michael Doe'}
                  value={values.name}
                  onChange={set('name')}
                  autoComplete="off"
                />
                {errors.name && <span className={s.errorMsg}>{errors.name}</span>}
              </div>

              {/* Alias */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="alias">
                  Alias <span className={s.required}>*</span>
                </label>
                <input
                  id="alias"
                  type="text"
                  className={inputCls('alias')}
                  placeholder="Known alternate name or alias"
                  value={values.alias}
                  onChange={set('alias')}
                  autoComplete="off"
                />
                {errors.alias && <span className={s.errorMsg}>{errors.alias}</span>}
              </div>

              {/* Country — searchable dropdown, full width */}
              <div className={`${s.fieldGroup} ${s.fieldFull}`}>
                <label className={s.fieldLabel} htmlFor="country-trigger">
                  Country <span className={s.required}>*</span>
                </label>
                <CountrySelect
                  value={values.country}
                  onChange={setCountry}
                  hasError={!!errors.country}
                />
                {errors.country && <span className={s.errorMsg}>{errors.country}</span>}
              </div>

            </div>
          </div>

          <hr className={s.sectionDivider} />

          {/* ════ SECTION 2 — Additional (optional) ════ */}
          <div className={s.sectionHeader}>
            <span className={`${s.sectionDot} ${s.sectionDotOptional}`} aria-hidden="true" />
            <h2 className={s.sectionTitle}>Additional Details</h2>
            <span className={s.sectionBadgeOpt}>Optional</span>
          </div>

          <div className={s.sectionBody}>
            <div className={s.fieldGrid}>

              {/* Date of Birth — Individual only */}
              {!isOrg && (
                <div className={s.fieldGroup}>
                  <label className={s.fieldLabel} htmlFor="date_of_birth">
                    Date of Birth
                  </label>
                  <input
                    id="date_of_birth"
                    type="date"
                    className={s.fieldInput}
                    value={values.date_of_birth}
                    onChange={set('date_of_birth')}
                    max={new Date().toISOString().split('T')[0]}
                  />
                </div>
              )}

              {/* Gender — Individual only */}
              {!isOrg && (
                <div className={s.fieldGroup}>
                  <label className={s.fieldLabel} htmlFor="gender">
                    Gender
                  </label>
                  <select
                    id="gender"
                    className={s.fieldSelect}
                    value={values.gender}
                    onChange={set('gender')}
                  >
                    <option value="">— Select gender —</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              )}

              {/* Address — full width */}
              <div className={`${s.fieldGroup} ${s.fieldFull}`}>
                <label className={s.fieldLabel} htmlFor="address">
                  Address
                </label>
                <textarea
                  id="address"
                  className={s.fieldTextarea}
                  placeholder="Street, city, state, postal code"
                  value={values.address}
                  onChange={set('address')}
                  rows={3}
                />
              </div>

              {/* PAN */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="pan">
                  PAN
                </label>
                <input
                  id="pan"
                  type="text"
                  className={`${s.fieldInput} ${s.fieldInputUpper}`}
                  placeholder="e.g. ABCDE1234F"
                  value={values.pan}
                  onChange={set('pan')}
                  maxLength={10}
                  autoComplete="off"
                />
              </div>

              {/* Phone Number */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="phone_number">
                  Phone Number
                </label>
                <input
                  id="phone_number"
                  type="tel"
                  className={s.fieldInput}
                  placeholder="e.g. +91 98765 43210"
                  value={values.phone_number}
                  onChange={set('phone_number')}
                  autoComplete="off"
                />
              </div>

              {/* Email */}
              <div className={s.fieldGroup}>
                <label className={s.fieldLabel} htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className={inputCls('email')}
                  placeholder="e.g. contact@example.com"
                  value={values.email}
                  onChange={set('email')}
                  autoComplete="off"
                />
                {errors.email && <span className={s.errorMsg}>{errors.email}</span>}
              </div>

            </div>
          </div>

          {/* ── Submit row ── */}
          <div className={s.submitRow}>
            <div className={s.submitMeta}>
              <span className={s.submitMetaTitle}>
                {loading ? 'Contacting PEP database…' : 'Ready to screen?'}
              </span>
              <span className={s.submitMetaHint}>5 required fields · 6 optional · results in seconds</span>
            </div>
            <button type="submit" className={s.submitBtn} disabled={loading}>
              {loading
                ? <><span className={s.spinner} aria-hidden="true" /> Screening…</>
                : 'Run PEP Screening →'
              }
            </button>
          </div>

        </form>
        )}

      </div>
    </div>
  );
}
