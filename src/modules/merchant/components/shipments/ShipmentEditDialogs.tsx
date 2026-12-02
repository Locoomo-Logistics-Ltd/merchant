"use client";

import { useState } from "react";
import { Input, Select, Textarea } from "@/components/ui";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { isValidPhone } from "@/lib/phone";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useMerchantAction } from "@/modules/merchant/hooks/use-merchant-action";
import { nairaToKobo } from "@/modules/merchant/lib/format";
import { HANDLING, SIZE_LABELS } from "@/modules/merchant/lib/labels";
import { parseMetadata } from "@/modules/merchant/schemas/shipment.schema";
import { fieldErrorMap } from "@/modules/merchant/lib/errors";
import { ConfirmDialog } from "@/modules/merchant/components/shared/ui";
import { NodePicker } from "./NodePicker";
import type { MerchantHandling, MerchantNode, MerchantParcelSize, Shipment, ShipmentParcelInput, UpdateShipmentPayload } from "@/core/types";

interface EditProps {
  shipment: Shipment;
  onSaved: (next: Shipment) => void;
  onClose: () => void;
}

function useUpdate({ shipment, onSaved }: EditProps) {
  const { mode } = useMerchant();
  return useMerchantAction({
    mutationFn: (payload: UpdateShipmentPayload) => merchantShippingService.updateShipment(mode, shipment.id, payload),
    success: "Shipment updated.",
    onSuccess: onSaved,
  });
}

export function EditReceiverDialog(props: EditProps) {
  const { receiver } = props.shipment;
  const [name, setName] = useState(receiver.name);
  const [phone, setPhone] = useState(receiver.phone);
  const [email, setEmail] = useState(receiver.email ?? "");
  const update = useUpdate(props);
  const errors = fieldErrorMap(update.error);

  // Only what changed; `"email": null` removes it.
  const changes: NonNullable<UpdateShipmentPayload["receiver"]> = {
    ...(name.trim() !== receiver.name ? { name: name.trim() } : {}),
    ...(phone.trim() !== receiver.phone ? { phone: phone.trim() } : {}),
    ...(email.trim() !== (receiver.email ?? "") ? { email: email.trim() || null } : {}),
  };
  const valid =
    name.trim().length >= 2 && isValidPhone(phone.replace(/[\s-]/g, "")) &&
    (!email.trim() || /^\S+@\S+\.\S+$/.test(email.trim())) && Object.keys(changes).length > 0;

  return (
    <ConfirmDialog title="Edit receiver" confirmLabel="Save" message="The buyer gets a fresh collection code." disabled={!valid}
      isPending={update.isPending} error={update.error} onClose={props.onClose} onConfirm={() => update.mutate({ receiver: changes })}>
      <Input label="Buyer's name" value={name} onChange={(e) => setName(e.target.value)} error={errors["receiver.name"]} />
      <Input label="Buyer's phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors["receiver.phone"]} />
      <Input label="Buyer's email (leave empty to remove)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors["receiver.email"]} />
    </ConfirmDialog>
  );
}

export function EditDestinationDialog(props: EditProps) {
  const [node, setNode] = useState<MerchantNode | null>(null);
  const update = useUpdate(props);
  return (
    <ConfirmDialog title="Change destination" confirmLabel="Save" disabled={!node || node.id === props.shipment.destination.nodeId}
      message="The shipment is re-quoted and the held amount adjusted."
      isPending={update.isPending} error={update.error} onClose={props.onClose} onConfirm={() => update.mutate({ destinationNodeId: node!.id })}>
      <NodePicker label="New collection station" placeholder={props.shipment.destination.nodeName ?? "Choose a station"} value={node} onChange={setNode}
        parcelSize={props.shipment.parcel.size} excludeId={props.shipment.origin.nodeId ?? undefined} />
    </ConfirmDialog>
  );
}

export function EditParcelDialog(props: EditProps) {
  const { parcel } = props.shipment;
  const [description, setDescription] = useState(parcel.description);
  const [size, setSize] = useState<MerchantParcelSize>(parcel.size);
  const [weight, setWeight] = useState(parcel.weightKg?.toString() ?? "");
  const [dims, setDims] = useState([parcel.lengthCm, parcel.widthCm, parcel.heightCm].map((n) => n?.toString() ?? ""));
  const [handling, setHandling] = useState<MerchantHandling[]>(parcel.handling);
  const [declared, setDeclared] = useState(parcel.declaredValueKobo !== null ? (parcel.declaredValueKobo / 100).toString() : "");
  const update = useUpdate(props);

  const filledDims = dims.filter(Boolean).length;
  const declaredKobo = declared ? nairaToKobo(declared) : null;
  const valid =
    description.trim().length >= 1 && description.trim().length <= 500 &&
    (!weight || (Number(weight) >= 0.1 && Number(weight) <= 1000)) &&
    (filledDims === 0 || (filledDims === 3 && dims.every((d) => Number(d) >= 1 && Number(d) <= 500))) &&
    (!declared || declaredKobo !== null);

  // The API replaces the whole parcel object.
  const body = (): ShipmentParcelInput => ({
    description: description.trim(),
    size,
    ...(weight ? { weightKg: Number(weight) } : {}),
    ...(filledDims === 3 ? { lengthCm: Number(dims[0]), widthCm: Number(dims[1]), heightCm: Number(dims[2]) } : {}),
    ...(handling.length ? { handling } : {}),
    ...(declaredKobo !== null ? { declaredValueKobo: declaredKobo } : {}),
  });

  return (
    <ConfirmDialog title="Edit parcel" confirmLabel="Save" message="The shipment is re-quoted and the held amount adjusted." disabled={!valid}
      isPending={update.isPending} error={update.error} onClose={props.onClose} onConfirm={() => update.mutate({ parcel: body() })}>
      <Input label="What's inside?" value={description} onChange={(e) => setDescription(e.target.value)} />
      <Select label="Size" value={size} onChange={(e) => setSize(e.target.value as MerchantParcelSize)}>
        {Object.entries(SIZE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </Select>
      <Input label="Weight (kg)" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
      <div className="grid grid-cols-3 gap-2">
        {["Length", "Width", "Height"].map((name, i) => (
          <Input key={name} label={`${name} (cm)`} inputMode="numeric" value={dims[i]} onChange={(e) => setDims(dims.map((d, j) => (j === i ? e.target.value : d)))} />
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(HANDLING) as MerchantHandling[]).map((flag) => (
          <label key={flag} className="flex items-center gap-1.5 text-[13px]">
            <input type="checkbox" checked={handling.includes(flag)} onChange={(e) => setHandling(e.target.checked ? [...handling, flag] : handling.filter((f) => f !== flag))} />
            {HANDLING[flag]}
          </label>
        ))}
      </div>
      <Input label="Value of the goods (₦)" inputMode="decimal" value={declared} onChange={(e) => setDeclared(e.target.value)} />
    </ConfirmDialog>
  );
}

export function EditMetadataDialog(props: EditProps) {
  const [text, setText] = useState(Object.entries(props.shipment.metadata ?? {}).map(([k, v]) => `${k}=${v}`).join("\n"));
  const update = useUpdate(props);
  const parsed = parseMetadata(text);
  return (
    <ConfirmDialog title="Edit metadata" confirmLabel="Save" message="This replaces all metadata." disabled={!!parsed.error}
      isPending={update.isPending} error={update.error} onClose={props.onClose} onConfirm={() => update.mutate({ metadata: parsed.value })}>
      <Textarea label="One key=value per line" rows={6} value={text} onChange={(e) => setText(e.target.value)} error={parsed.error ?? undefined} />
    </ConfirmDialog>
  );
}
