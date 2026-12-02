"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge, Button, Input, Select } from "@/components/ui";
import { merchantAccountService } from "@/core/api/services/merchant-account.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { useCurrentUser } from "@/store/auth.store";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { formatDateTime } from "@/modules/merchant/lib/format";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/modules/merchant/lib/labels";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { ConfirmDialog, Loading, MerchantError, Page, Row, Rows, Section } from "@/modules/merchant/components/shared/ui";
import type { MerchantInviteRole, TeamMember } from "@/core/types";

const INVITABLE = Object.keys(ROLE_DESCRIPTIONS) as MerchantInviteRole[];

export function TeamScreen() {
  const { can } = useMerchant();
  const me = useCurrentUser();
  const manage = can("team.manage");
  const owns = can("ownership");
  const team = useQuery({ queryKey: QUERY_KEYS.merchantTeam, queryFn: merchantAccountService.getTeam });
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [transferring, setTransferring] = useState<TeamMember | null>(null);

  const refresh = [QUERY_KEYS.merchantTeam];
  const changeRole = useMerchantAction({
    mutationFn: ({ id, role }: { id: string; role: MerchantInviteRole }) => merchantAccountService.changeRole(id, role),
    invalidate: [...refresh, QUERY_KEYS.merchantOverview],
    invalidateOnError: true,
    success: "Role updated.",
  });
  const remove = useMerchantAction({
    mutationFn: merchantAccountService.removeMember,
    invalidate: refresh,
    success: "Removed from the team.",
    onSuccess: () => setRemoving(null),
  });
  const revoke = useMerchantAction({ mutationFn: merchantAccountService.revokeInvite, invalidate: refresh, success: "Invitation revoked." });
  const transfer = useMerchantAction({
    mutationFn: merchantAccountService.transferOwnership,
    // My own role changes too.
    invalidate: [...refresh, QUERY_KEYS.merchantOverview],
    success: "Ownership transferred. You're now an admin.",
    onSuccess: () => setTransferring(null),
  });

  return (
    <Page title="Team">
      {team.isLoading && <Loading />}
      <MerchantError error={team.error ?? changeRole.error ?? revoke.error} />
      {manage && <InviteForm />}

      {team.data && (
        <Rows>
          {team.data.members.map((member) => {
            const isOwnerRow = member.role === "owner";
            const isMe = member.userId === me?.id;
            return (
              <Row
                key={member.id}
                title={<>{member.firstName} {member.lastName} {isMe && <Badge tone="info">You</Badge>}</>}
                subtitle={member.email}
                meta={`${ROLE_LABELS[member.role] ?? member.role} · joined ${formatDateTime(member.joinedAt)}`}
                aside={
                  !isOwnerRow && (
                    <>
                      {manage && (
                        <Select
                          aria-label={`Role for ${member.email}`}
                          className="h-9 text-[12.5px]"
                          value={member.role}
                          disabled={changeRole.isPending}
                          onChange={(e) => changeRole.mutate({ id: member.id, role: e.target.value as MerchantInviteRole })}
                        >
                          {INVITABLE.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                        </Select>
                      )}
                      <div className="flex gap-1">
                        {owns && <Button size="sm" variant="ghost" onClick={() => { transfer.reset(); setTransferring(member); }}>Make owner</Button>}
                        {manage && !isMe && <Button size="sm" variant="ghost" onClick={() => { remove.reset(); setRemoving(member); }}>Remove</Button>}
                      </div>
                    </>
                  )
                }
              />
            );
          })}
        </Rows>
      )}

      {!!team.data?.invites.length && (
        <Section title="Pending invitations">
          <ul className="flex flex-col gap-2">
            {team.data.invites.map((invite) => (
              <li key={invite.id} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="min-w-0 break-words">
                  <strong>{invite.email}</strong> · {ROLE_LABELS[invite.role] ?? invite.role} · expires {formatDateTime(invite.expiresAt)}
                </span>
                {manage && (
                  <Button size="sm" variant="ghost" isLoading={revoke.isPending && revoke.variables === invite.id} onClick={() => revoke.mutate(invite.id)}>
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {removing && (
        <ConfirmDialog title="Remove team member?" danger confirmLabel="Remove"
          message={`${removing.email} will lose access to this business.`}
          isPending={remove.isPending} error={remove.error}
          onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id)} />
      )}
      {transferring && (
        <ConfirmDialog title={`Make ${transferring.firstName} the owner?`} danger confirmLabel="Transfer ownership"
          message="You'll no longer be able to close the account or transfer ownership. You become an admin."
          isPending={transfer.isPending} error={transfer.error}
          onClose={() => setTransferring(null)} onConfirm={() => transfer.mutate(transferring.id)} />
      )}
    </Page>
  );
}

function InviteForm() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MerchantInviteRole>("operations");
  const invite = useMerchantAction({
    mutationFn: merchantAccountService.invite,
    invalidate: [QUERY_KEYS.merchantTeam],
    success: (sent) => `Invitation sent to ${sent.email}. It expires in 7 days.`,
    onSuccess: () => setEmail(""),
  });
  const valid = /^\S+@\S+\.\S+$/.test(email.trim());

  return (
    <Section title="Invite someone">
      <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (valid && !invite.isPending) invite.mutate({ email: email.trim(), role }); }}>
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fieldErrorMap(invite.error).email} />
        <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as MerchantInviteRole)}>
          {INVITABLE.map((value) => <option key={value} value={value}>{ROLE_LABELS[value]}</option>)}
        </Select>
        <p className="text-[12px] text-text-muted">{ROLE_DESCRIPTIONS[role]}</p>
        <MerchantError error={invite.error} />
        <Button type="submit" disabled={!valid} isLoading={invite.isPending}>Send invitation</Button>
      </form>
    </Section>
  );
}
