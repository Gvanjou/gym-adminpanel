import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Badge, Loading, PageHeader, Section, Table, TableSkeleton } from '@/components/layout';
import { NoAccess } from '@/components/NoAccess';
import { Avatar, Status } from '@/components/people';
import { InviteForm } from '@/features/InviteForm';
import { MfaResetControl, RoleControl, StatusControl } from '@/features/StaffControls';
import { fill, formatDate, formatDateTime, formatRelative, type Dict, type Lang } from '@/i18n';
import { ROLE_PERMISSIONS, type StaffMember } from '@/lib/api/types';
import { STAFF_ROLE_ORDER } from '@/lib/format';
import { can, load, read, requestNow } from '@/server/data';
import { getI18n } from '@/server/lang';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.staff.title };
}

/** A member without an app can still set one up (security review L4); past the time, an owner's reset reopens it. */
const setupOpen = (s: StaffMember, now: number) => s.mfaSetupUntil !== null && Date.parse(s.mfaSetupUntil) > now;

function status(d: Dict, lang: Lang, s: StaffMember, now: number) {
  if (s.status === 'invited' && s.inviteExpiresAt) {
    return Date.parse(s.inviteExpiresAt) > now ? (
      <Badge tone="iris">{fill(d.staff.invitedUntil, { date: formatDate(lang, s.inviteExpiresAt) })}</Badge>
    ) : (
      <Badge tone="warn">{d.staff.inviteExpired}</Badge>
    );
  }
  return <Status tone={s.status === 'active' ? (s.sessions ? 'iris' : 'neutral') : 'warn'}>{s.sessions && s.status === 'active' ? d.staff.signedInNow : d.status[s.status]}</Status>;
}

export default async function Staff() {
  const { lang, d } = await getI18n();
  return (
    <>
      <PageHeader title={d.staff.title} lead={d.staff.lead} />
      <Suspense fallback={<Loading label={d.common.loading}><TableSkeleton rows={4} /></Loading>}>
        <Body lang={lang} d={d} />
      </Suspense>
    </>
  );
}

async function Body({ lang, d }: { lang: Lang; d: Dict }) {
  const t = d.staff;
  const { me, data } = await load('staff.view', read.staff);
  if (!data) return <NoAccess text={d.error.noAccess} />;
  const { staff } = data;
  const manage = can(me, 'staff.manage');
  const now = await requestNow();
  const head = [t.name, t.role, t.colStatus, t.colLast];

  return (
    <>

      {manage ? (
        <Section title={t.invite} aside={t.inviteAside}>
          <InviteForm d={d} />
        </Section>
      ) : null}

      <Section title={fill(t.members, { n: staff.length })}>
        <Table label={t.table} head={manage ? [...head, ''] : head}>
          {staff.map((s) => {
            const self = s.id === me.id;
            return (
              <tr key={s.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} />
                    <div className="min-w-0">
                      <p className="truncate">
                        {s.name}
                        {self ? <span className="text-faint"> ({d.common.you})</span> : null}
                      </p>
                      <p className="truncate text-sm text-faint">{s.email}</p>
                    </div>
                  </div>
                </td>
                <td>{manage && !self ? <RoleControl staffId={s.id} name={s.name} label={fill(t.roleOf, { name: s.name })} role={s.role} roles={d.role} d={t} saveLabel={d.common.save} /> : d.role[s.role]}</td>
                <td>
                  <div className="grid justify-items-start gap-1.5">
                    {status(d, lang, s, now)}
                    {s.mfa ? <Badge tone="iris">{t.mfaOn}</Badge> : s.status !== 'disabled' ? <Badge tone="warn">{t.mfaMissing}</Badge> : null}
                    {!s.mfa && s.status !== 'disabled' ? (
                      <p className="text-sm text-faint">{setupOpen(s, now) ? fill(t.mfaSetupBy, { time: formatDateTime(lang, s.mfaSetupUntil!) }) : t.mfaSetupClosed}</p>
                    ) : null}
                  </div>
                </td>
                <td className="whitespace-nowrap text-muted">
                  {s.lastSignInAt ? <span title={formatDateTime(lang, s.lastSignInAt)}>{formatRelative(lang, s.lastSignInAt, now)}</span> : d.common.never}
                  {s.sessions > 1 ? <p className="text-sm text-faint">{fill(t.sessions, { n: s.sessions })}</p> : null}
                </td>
                {manage ? (
                  <td className="text-right">
                    {self ? null : (
                      <div className="inline-flex justify-end gap-2 whitespace-nowrap">
                        {s.mfa || (s.status !== 'disabled' && !setupOpen(s, now)) ? <MfaResetControl staffId={s.id} name={s.name} d={t} /> : null}
                        <StatusControl staffId={s.id} name={s.name} active={s.status !== 'disabled'} d={t} />
                      </div>
                    )}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </Table>
      </Section>

      <Section title={t.roles}>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STAFF_ROLE_ORDER.map((r) => (
            <li key={r} className="panel grid content-start gap-2 p-4">
              <p className="flex items-center justify-between gap-2 font-medium">
                {d.role[r]}
                <span className="num text-xs font-normal text-faint">{staff.filter((s) => s.role === r && s.status !== 'disabled').length}</span>
              </p>
              <p className="text-sm text-muted">{d.roleHint[r]}</p>
              <div aria-hidden="true" className="mt-1 flex gap-0.5">
                {ROLE_PERMISSIONS.owner.map((p) => (
                  <span key={p} className={`h-1 flex-1 rounded-full ${ROLE_PERMISSIONS[r].includes(p) ? 'bg-chart-1' : 'bg-elevated'}`} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
