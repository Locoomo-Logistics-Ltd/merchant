"use client";

import { useState } from "react";
import { Badge, Button, Input, Modal } from "@/components/ui";
import { MapPinIcon, ChevronRightIcon } from "@/components/icons";
import { MapViewDynamic } from "@/components/maps/MapViewDynamic";
import { merchantShippingService } from "@/core/api/services/merchant-shipping.service";
import { QUERY_KEYS } from "@/core/config/constants";
import { env } from "@/core/config/env";
import { getTodayHoursText } from "@/lib/opening-hours";
import { useMerchant } from "@/modules/merchant/hooks/use-merchant";
import { useCursorList } from "@/modules/merchant/hooks/use-cursor-list";
import { useDebounced } from "@/modules/merchant/hooks/use-debounced";
import { ListState } from "@/modules/merchant/components/shared/ui";
import type { MerchantNode, MerchantParcelSize } from "@/core/types";

interface NodePickerProps {
  label: string;
  placeholder: string;
  value: MerchantNode | null;
  onChange: (node: MerchantNode | null) => void;
  parcelSize?: MerchantParcelSize;
  excludeId?: string;
  error?: string;
}

/** Choose a pickup station (guide §12.5). Store the id; names are for display. */
export function NodePicker({ label, placeholder, value, onChange, parcelSize, excludeId, error }: NodePickerProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-text-secondary">{label}</span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`flex items-center gap-3 rounded-[12px] border bg-bg-card px-3.5 py-3 text-left ${error ? "border-status-danger" : "border-border-default"}`}
        aria-label={`${label}: ${value ? value.name : placeholder}`}
      >
        <MapPinIcon size={16} className="text-brand-blue shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block text-[13.5px] font-medium text-text-primary truncate">{value?.name ?? placeholder}</span>
          {value && <span className="block text-[12px] text-text-muted truncate">{value.address}, {value.city}</span>}
        </span>
        <ChevronRightIcon size={15} className="text-text-muted shrink-0" />
      </button>
      {error && <p className="text-[12px] text-status-danger" role="alert">{error}</p>}
      {open && (
        <NodeSearch title={label} parcelSize={parcelSize} excludeId={excludeId} selectedId={value?.id}
          onClose={() => setOpen(false)} onPick={(node) => { onChange(node); setOpen(false); }} />
      )}
    </div>
  );
}

function NodeSearch({
  title, parcelSize, excludeId, selectedId, onPick, onClose,
}: {
  title: string;
  parcelSize?: MerchantParcelSize;
  excludeId?: string;
  selectedId?: string;
  onPick: (node: MerchantNode) => void;
  onClose: () => void;
}) {
  const { mode } = useMerchant();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  // Asked only when the user taps — no permission prompt on open.
  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const near = position ? `${position.lat},${position.lng}` : undefined;

  const list = useCursorList(QUERY_KEYS.merchantScoped(mode, "nodes", q, near ?? "", parcelSize ?? ""), (cursor) =>
    merchantShippingService.listNodes(mode, {
      cursor, limit: 30, q: q || undefined, near, radiusKm: near ? 50 : undefined, parcelSize,
    })
  );
  const nodes = list.items.filter((node) => node.id !== excludeId);

  const locate = () => {
    if (!navigator.geolocation) return setLocationError("Location isn't supported on this device.");
    navigator.geolocation.getCurrentPosition(
      (result) => { setLocationError(null); setPosition({ lat: result.coords.latitude, lng: result.coords.longitude }); },
      () => setLocationError("We couldn't get your location. Search by name or area instead."),
      { timeout: 8000, maximumAge: 60_000 }
    );
  };

  return (
    <Modal title={title} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Input aria-label="Search stations" placeholder="Search name, address or area" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={position ? () => setPosition(null) : locate}>
            {position ? "Stop sorting by distance" : "Near me (50 km)"}
          </Button>
        </div>
        {locationError && <p className="text-[12px] text-status-warning" role="status">{locationError}</p>}
        {position && env.geoapifyApiKey && nodes.length > 0 && (
          <div className="h-44 rounded-[12px] overflow-hidden border border-border-default">
            <MapViewDynamic
              center={position}
              zoom={11}
              userPosition={position}
              markers={nodes.map((n) => ({ id: n.id, position: { lat: n.latitude, lng: n.longitude }, title: n.name, subtitle: n.address, color: n.id === selectedId ? "#006CDF" : "#4A5C7D", isSelected: n.id === selectedId }))}
              onMarkerClick={(id) => { const node = nodes.find((n) => n.id === id); if (node) onPick(node); }}
            />
          </div>
        )}
        <ListState list={{ ...list, items: nodes }} empty={{ title: "No stations found", description: "Try another name or area." }}>
          <ul className="flex flex-col gap-2">
            {nodes.map((node) => (
              <li key={node.id}>
                <button type="button" onClick={() => onPick(node)}
                  className={`w-full text-left rounded-[12px] border p-3 ${node.id === selectedId ? "border-brand-blue bg-status-info-bg" : "border-border-default"}`}>
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-text-primary">{node.name}</span>
                    {node.distanceKm !== null && <span className="text-[12px] text-text-muted shrink-0">{node.distanceKm} km</span>}
                  </span>
                  <span className="block text-[12.5px] text-text-secondary">{node.address}, {node.city}</span>
                  <span className="flex items-center gap-2 text-[12px] text-text-muted">
                    {getTodayHoursText(node.openingHours)}
                    {!node.acceptingParcels && <Badge tone="warning">Busy right now</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </ListState>
      </div>
    </Modal>
  );
}
