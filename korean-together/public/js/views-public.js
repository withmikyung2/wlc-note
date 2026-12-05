import { S, render } from './app.js';
import { t, L, getLang } from './i18n.js';
import { esc, api, fmtDT, fmtDate, fmtMoney, refConversions, localTz, toast, safeHref } from './util.js';


export const userTz = () => S.user?.timezone || localTz();

export function priceHtml(course, { withRef = true } = {}) {
  if (!course.price) return `<span class="badge warn">${esc(t('tbd'))}</span>`;
  const refs = withRef ? refConversions(course.price.amount, course.price.currency, S.boot.settings.reference_rates) : [];
  return `<strong>${esc(fmtMoney(course.price.amount, course.price.currency))}</strong>
    ${refs.length ? `<div class="small muted">${esc(t('ref_conv'))}: ≈ ${esc(refs.join(' / '))} — ${esc(t('ref_conv_note'))}</div>` : ''}`;
}

export const formatLabel = (f) => t('fmt_' + f);
export const reasonText = (r) => t('r_' + r);

export function sessionTimes(iso, baseTz) {
  const mine = userTz();
  return `<div>${esc(fmtDT(iso, baseTz))} <span class="small muted">(${esc(t('base_time'))} ${esc(baseTz)})</span></div>
    ${mine !== baseTz ? `<div class="small">${esc(t('local_time'))}: ${esc(fmtDT(iso, mine))} <span class="muted">(${esc(mine)})</span></div>` : ''}`;
}

function courseCard(c, i) {
  const open = c.sections.filter((s) => s.purchasable).length;
  const count = c.sessionCount ? `${c.sessionCount}${getLang() === 'ko' ? t('times') : ' ' + t('times')}` : t('tbd');
  return `<article class="card course-card">
    <div class="course-no" aria-hidden="true">0${i + 1}</div>
    <h3>${esc(L(c.title))}</h3>
    <p class="muted">${esc(L(c.summary))}</p>
    <dl class="mini">
      <dt>${esc(t('d_level'))}</dt><dd>${esc(L(c.level))}</dd>
      <dt>${esc(t('d_count'))}</dt><dd>${esc(count)}</dd>
      <dt>${esc(t('d_price'))}</dt><dd>${priceHtml(c, { withRef: false })}</dd>
    </dl>
    <div class="actions">
      ${open ? `<span class="badge green">${esc(t('apply'))} · ${open}</span>` : `<span class="badge">${esc(t('r_schedule_tbd'))}</span>`}
      <a class="btn block" href="#/courses/${encodeURIComponent(c.slug)}">${esc(t('view_detail'))}<span class="sr-only">: ${esc(L(c.title))}</span></a>
    </div>
  </article>`;
}

export const forms = {
  async inquiry(form, fd) {
    await api('POST', '/api/public/inquiries', { email: fd.get('email'), subject: fd.get('subject'), body: fd.get('body'), kind: fd.get('kind') });
    form.reset();
    toast(t('help_sent'));
    form.querySelector('.form-ok').textContent = t('help_sent');
  }
};

function inquiryForm(kind = 'general', subject = '') {
  return `<form data-form="inquiry" class="card" novalidate>
    <div class="field"><label for="iq-email">${esc(t('email'))} <span class="req">*</span></label>
      <input id="iq-email" name="email" type="email" autocomplete="email" required value="${esc(S.user?.email || '')}" ${S.user ? 'readonly' : ''}></div>
    <div class="field"><label for="iq-kind">${esc(t('kind'))}</label>
      <select id="iq-kind" name="kind">${['general', 'consult', 'trial', 'refund', 'tech'].map((k) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${esc(t('k_' + k))}</option>`).join('')}</select></div>
    <div class="field"><label for="iq-subject">${esc(t('subject'))} <span class="req">*</span></label><input id="iq-subject" name="subject" type="text" required value="${esc(subject)}"></div>
    <div class="field"><label for="iq-body">${esc(t('message'))} <span class="req">*</span></label><textarea id="iq-body" name="body" required></textarea></div>
    <p class="error-text form-error" role="alert" tabindex="-1"></p><p class="form-ok" role="status" style="color:var(--green)"></p>
    <button class="btn" type="submit" ${S.boot.serverConnected ? '' : 'disabled'}>${esc(t('send'))}</button>
  </form>`;
}

function faqList(limit) {
  const list = limit ? S.boot.faqs.slice(0, limit) : S.boot.faqs;
  return list.map((f) => `<details class="faq"><summary>${esc(L(f.q))}</summary><p>${esc(L(f.a))}</p></details>`).join('');
}

function teacherCards() {
  if (!S.boot.instructors.length) return `<div class="card"><p class="muted">${esc(t('teacher_pending'))}</p></div>`;
  return S.boot.instructors.map((i) => `<article class="card">
    <div class="row" style="align-items:flex-start;gap:20px">
      ${i.photoUrl ? `<img src="${safeHref(i.photoUrl)}" alt="" width="120" height="120" style="border-radius:16px;object-fit:cover">` : ''}
      <div style="flex:1;min-width:240px">
        <h3>${esc(L(i.name))}</h3>
        <p style="white-space:pre-line">${esc(L(i.bio))}</p>
        ${i.qualifications ? `<p><strong>${esc(t('qualifications'))}</strong><br><span style="white-space:pre-line">${esc(i.qualifications)}</span></p>` : ''}
        ${i.career ? `<p><strong>${esc(t('career'))}</strong><br><span style="white-space:pre-line">${esc(i.career)}</span></p>` : ''}
      </div>
    </div></article>`).join('');
}

function howSteps() {
  return `<ol class="flow">${[1, 2, 3].map((n) => `<li><strong>${esc(t('how_' + n))}</strong><p class="muted small">${esc(t('how_' + n + 'd'))}</p></li>`).join('')}</ol>`;
}

function courseGrid() {
  return `<div class="grid g3">${S.boot.courses.map(courseCard).join('')}</div>`;
}

// 홈: 첫 화면 → 과정 3개 → 신청 3단계 → 자주 묻는 질문. 이 네 가지만 둠
export function home() {
  const s = S.boot.settings;
  const notices = S.boot.notices.length ? `<div class="banner info" role="note"><strong>${esc(L(S.boot.notices[0].title))}</strong> — ${esc(L(S.boot.notices[0].body))}</div>` : '';
  return `<div class="wrap">${notices}
    <section class="hero" aria-labelledby="hero-title">
      <p class="eyebrow">${esc(getLang() === 'en' ? s.site_name_en : s.site_name_ko)}</p>
      <h1 id="hero-title">${esc(L({ ko: s.tagline_ko, en: s.tagline_en }))}</h1>
      <p class="lead">${esc(L({ ko: s.intro_ko, en: s.intro_en }))}</p>
      <ul class="tags" aria-label="${esc(t('h_courses'))}">${t('for_tags').split('|').map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <div class="row"><a class="btn" href="#/courses">${esc(t('hero_courses'))}</a><a class="btn outline" href="#/how">${esc(t('nav_how'))}</a></div>
    </section>
    <section class="block" aria-labelledby="h-courses"><div class="section-head"><h2 id="h-courses">${esc(t('h_courses'))}</h2><p>${esc(t('h_courses_d'))}</p></div>${courseGrid()}</section>
    <section class="block" aria-labelledby="h-how"><div class="section-head"><h2 id="h-how">${esc(t('h_how'))}</h2></div>${howSteps()}</section>
    <section class="block" aria-labelledby="h-faq"><div class="section-head"><h2 id="h-faq">${esc(t('home_faq_title'))}</h2></div>${faqList(3)}
      <p><a class="btn outline" href="#/help">${esc(t('more_faq'))}</a></p></section>
  </div>`;
}

export function courses() {
  return `<div class="wrap"><h1>${esc(t('h_courses'))}</h1><p class="lead muted">${esc(t('h_courses_d'))}</p>${courseGrid()}</div>`;
}

export function how() {
  return `<div class="wrap"><h1>${esc(t('h_how'))}</h1>${howSteps()}
    <div class="row" style="margin-top:24px"><a class="btn" href="#/courses">${esc(t('hero_courses'))}</a><a class="btn outline" href="#/help">${esc(t('more_faq'))}</a></div></div>`;
}

export function courseDetail({ slug }) {
  const c = S.boot.courses.find((x) => x.slug === slug);
  if (!c) return notFound();
  const goals = L(c.goals) || [];
  const purchasable = c.sections.filter((s) => s.purchasable);
  const count = c.sessionCount ? `${c.sessionCount}${getLang() === 'ko' ? t('times') : ' ' + t('times')}` : t('tbd');
  const mins = c.minutesPerSession ? `${t('per')} ${c.minutesPerSession}${t('minutes')}` : t('tbd');
  const firstSection = c.sections.find((s) => s.sessions.length);
  const sectionsHtml = c.sections.length ? c.sections.map((s) => `<div class="card">
      <div class="row between"><h3>${esc(L(s.label) || formatLabel(s.format))}</h3><span class="badge">${esc(formatLabel(s.format))}</span></div>
      <p class="small">${esc(t('capacity'))} ${s.capacity} · ${esc(t('seats_left'))} ${s.remaining}${esc(t('seats'))}
        ${s.enrollDeadline ? ` · ~${esc(fmtDate(s.enrollDeadline, s.timezone))}` : ''}</p>
      ${s.sessions.length ? `<div>${esc(t('d_start'))}: ${sessionTimes(s.sessions[0].startsAt, s.timezone)}</div>
        <details><summary>${esc(t('schedule'))} (${s.sessions.length})</summary><ol class="lessons">${s.sessions.map((x) => `<li>${sessionTimes(x.startsAt, s.timezone)}</li>`).join('')}</ol></details>`
        : `<p class="muted">${esc(t('r_schedule_tbd'))}</p>`}
      <div class="row" style="margin-top:10px">${s.purchasable
        ? `<a class="btn" href="#/apply?course=${encodeURIComponent(c.slug)}&section=${s.id}">${esc(t('apply'))}</a>`
        : s.blockedReasons.map((r) => `<span class="badge warn">${esc(reasonText(r))}</span>`).join(' ')}</div>
    </div>`).join('') : `<div class="card"><p class="muted">${esc(t('no_sections'))} ${esc(t('tbd'))}</p></div>`;
  return `<div class="wrap">
    <p><a href="#/courses">← ${esc(t('nav_courses'))}</a></p>
    <h1>${esc(L(c.title))}</h1>
    <p class="lead muted">${esc(L(c.summary))}</p>
    <div class="quick">
      <div><span>${esc(t('d_level'))}</span><b>${esc(L(c.level))}</b></div>
      <div><span>${esc(t('d_format'))}</span><b>${c.formats.map((f) => esc(formatLabel(f))).join(' · ')}</b></div>
      <div><span>${esc(t('d_count'))}</span><b>${esc(count)} · ${esc(mins)}</b></div>
      <div><span>${esc(t('d_price'))}</span><b>${priceHtml(c)}</b></div>
    </div>
    ${purchasable.length ? '' : `<div class="banner warn" id="why-blocked">${esc(t('blocked_pay'))}</div>`}
    <div class="grid g2">
      <section class="card"><h2 class="h3">${esc(t('course_goals'))}</h2><ul class="plain">${goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
        <p class="small muted" style="margin-top:12px">${esc(t('d_pre'))}: ${esc(L(c.prerequisites))}</p></section>
      <section class="card"><h2 class="h3">${esc(t('course_lessons'))}</h2><ol class="lessons">${c.lessons.map((l) => `<li>${esc(L(l.title))}</li>`).join('')}</ol></section>
    </div>
    <section class="block" aria-labelledby="h-sec"><h2 id="h-sec">${esc(t('pick_section'))}</h2><div class="stack">${sectionsHtml}</div></section>
    <details class="faq more"><summary>${esc(t('more_info'))}</summary>
      <dl class="facts">
        <dt>${esc(t('d_teacher'))}</dt><dd>${c.instructor ? `<a href="#/teacher">${esc(L(c.instructor.name))}</a>` : esc(t('tbd'))}</dd>
        <dt>${esc(t('d_tz'))}</dt><dd>${firstSection ? esc(firstSection.timezone) : esc(t('tbd'))} · ${esc(t('local_time'))}: ${esc(userTz())}</dd>
        <dt>${esc(t('d_materials'))}</dt><dd>${esc(L(c.materials)) || esc(t('tbd'))}</dd>
        <dt>${esc(t('d_refund'))}</dt><dd style="white-space:pre-line">${esc(L(c.refundPolicy)) || `<span class="badge warn">${esc(t('r_refund_policy_tbd'))}</span>`}</dd>
      </dl>
      <p><a href="#/help?kind=consult&course=${encodeURIComponent(c.slug)}">${esc(t('consult'))}</a></p>
    </details>
  </div>`;
}

function orgInfo() {
  const s = S.boot.settings;
  const rows = [['org', s.org_name], ['rep', s.representative], ['addr', s.address], ['contact_email', s.contact_email], ['phone', s.phone]];
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${esc(t(k))}</dt><dd>${v ? esc(v) : `<span class="muted">${esc(t('org_pending'))}</span>`}</dd>`).join('')}</dl>`;
}

export function teacher() {
  return `<div class="wrap"><h1>${esc(t('nav_teacher'))}</h1><div class="stack">${teacherCards()}</div></div>`;
}

export function help(params, q) {
  const course = S.boot.courses.find((c) => c.slug === q.get('course'));
  return `<div class="wrap"><h1>${esc(t('help_title'))}</h1>
    <section class="block"><h2>${esc(t('home_faq_title'))}</h2>${faqList()}</section>
    <section class="block" id="contact"><h2>${esc(t('help_contact'))}</h2>
      <div class="grid g2">${inquiryForm(q.get('kind') || 'general', course ? `[${L(course.title)}] ${t('consult')}` : '')}
      <div class="card"><h3>${esc(t('org'))}</h3>${orgInfo()}
        <p style="margin-top:16px"><a href="#/legal/terms">${esc(t('legal_terms'))}</a> · <a href="#/legal/privacy">${esc(t('legal_privacy'))}</a> · <a href="#/legal/refund">${esc(t('legal_refund'))}</a></p></div></div>
    </section></div>`;
}

export function legal({ kind }) {
  const s = S.boot.settings;
  const map = { terms: ['legal_terms', s.terms_ko, s.terms_en], privacy: ['legal_privacy', s.privacy_ko, s.privacy_en], refund: ['legal_refund', s.refund_general_ko, s.refund_general_en] };
  const [title, ko, en] = map[kind] || map.terms;
  const body = L({ ko, en });
  const perCourse = kind === 'refund' ? S.boot.courses.map((c) => `<h3>${esc(L(c.title))}</h3><p style="white-space:pre-line">${esc(L(c.refundPolicy)) || esc(t('r_refund_policy_tbd'))}</p>`).join('') : '';
  return `<div class="wrap"><h1>${esc(t(title))}</h1><div class="card">
    ${body ? `<div style="white-space:pre-line">${esc(body)}</div>` : `<div class="banner warn">${esc(t('legal_pending'))}</div>`}
    ${perCourse}</div></div>`;
}

export function notFound() {
  return `<div class="wrap"><h1>404</h1><p><a href="#/">${esc(t('nav_home'))}</a></p></div>`;
}

export function afterRender() {}
export { render };
