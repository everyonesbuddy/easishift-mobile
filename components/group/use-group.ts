import { useCallback, useEffect, useState } from "react";

import api from "@/config/api";

export type GroupBuilding = { _id: string; name: string; facilityType?: string | null; setupDone: boolean };

export type MyGroup = {
  group: { _id: string; name: string } | null;
  role?: string;
  roleLabel?: string;
  canManage?: boolean;
  buildings?: GroupBuilding[];
  currentTenantId?: string;
};

// GET /groups/me, shared by the top bar, the community sheet and the group screen.
let cached: MyGroup | null = null;
let cachedFor = "";
let inflight: Promise<MyGroup | null> | null = null;
const listeners = new Set<(g: MyGroup | null) => void>();

function loadGroup(key: string, force = false): Promise<MyGroup | null> {
  if (!force && cached && cachedFor === key) return Promise.resolve(cached);
  if (!force && inflight) return inflight;
  inflight = api
    .get("/groups/me")
    .then((res) => {
      cached = res.data as MyGroup;
      cachedFor = key;
      listeners.forEach((fn) => fn(cached));
      return cached;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/**
 * The group, my group role and the communities I can open. `key` is the
 * open community, so switching reloads it. Only fetched for group people.
 */
export function useGroup(enabled: boolean, key: string) {
  const [data, setData] = useState<MyGroup | null>(cached && cachedFor === key ? cached : null);
  useEffect(() => {
    if (!enabled) return undefined;
    listeners.add(setData);
    loadGroup(key).then((g) => g && setData(g));
    return () => {
      listeners.delete(setData);
    };
  }, [enabled, key]);
  const refresh = useCallback(() => loadGroup(key, true), [key]);
  return { group: enabled ? data : null, refresh };
}
