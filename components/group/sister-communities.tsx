import { useState } from "react";
import { Text, View } from "react-native";

import { Avatar, Button, Card, Notice, type NoticeValue, SectionLabel, kit } from "@/components/ios/kit";
import api from "@/config/api";
import { IOS, apiError } from "@/constants/ios";

type FloatCandidate = {
  staffId: string;
  name: string;
  home?: string;
  phone?: string | null;
  weekHours: number;
  overtimeIfAssigned?: boolean;
  eligible: boolean;
  reasons?: string[];
};

const REASON: Record<string, string> = { role: "different role", certification: "missing certification", conflict: "working then", time_off: "off then" };
const phone = (p?: string | null) => (p ? p.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3") : null);

/**
 * In an open spot, for a community in a group: staff at the other
 * communities who said they'll float and could take it. Hours count
 * across every community, so "would be overtime" is the real answer.
 */
export default function SisterCommunities({
  coverageId,
  onChanged,
  onAssigned,
}: {
  coverageId: string;
  onChanged: () => void;
  /** Shown by the sheet: filling the spot can hide this block. */
  onAssigned?: (message: string) => void;
}) {
  const [data, setData] = useState<{ candidates: FloatCandidate[]; willingAtOtherBuildings?: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeValue>(null);

  const load = async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await api.get("/groups/float/candidates", { params: { coverageId } });
      setData(res.data);
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, "Couldn't check sister communities") });
    } finally {
      setLoading(false);
    }
  };

  const assign = async (c: FloatCandidate) => {
    setBusy(c.staffId);
    setNotice(null);
    try {
      const res = await api.post("/groups/float/assign", { coverageId, staffId: c.staffId });
      const call = phone(c.phone);
      const text = `${c.name} added from ${res.data?.from || "a sister community"}. Send the week to let them know${call ? `, or call ${call}` : ""}.`;
      if (onAssigned) onAssigned(text);
      else setNotice({ kind: "success", text });
      setData(null);
      onChanged();
    } catch (err) {
      setNotice({ kind: "error", text: apiError(err, "Couldn't add them") });
    } finally {
      setBusy(null);
    }
  };

  if (!data) {
    return (
      <View style={{ gap: 6 }}>
        {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
        <Button kind="tinted" small icon="share-2" title={loading ? "Checking…" : "Ask sister communities"} busy={loading} onPress={load} style={{ alignSelf: "flex-start" }} />
        <Text style={[kit.caption, { paddingHorizontal: 4 }]}>Staff at your other communities who said they&apos;ll float.</Text>
      </View>
    );
  }

  const yes = data.candidates.filter((c) => c.eligible);
  const no = data.candidates.filter((c) => !c.eligible);
  return (
    <View>
      <SectionLabel>{`From sister communities (${yes.length})`}</SectionLabel>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      {!data.willingAtOtherBuildings ? (
        <Notice notice={{ kind: "info", text: "Nobody at your other communities is in the float pool yet. Add people on wisershifts.com under Group → Float pool." }} />
      ) : !yes.length ? (
        <Notice
          notice={{
            kind: "info",
            text: `Nobody in the float pool can take this one${no.length ? ` (${no.map((c) => `${c.name}: ${(c.reasons || []).map((r) => REASON[r] || r).join(", ")}`).join("; ")})` : ""}.`,
          }}
        />
      ) : (
        <Card padded={false}>
          {yes.map((c, i) => (
            <View
              key={c.staffId}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderTopWidth: i ? 0.5 : 0,
                borderTopColor: IOS.hairline,
              }}
            >
              <Avatar name={c.name} color={IOS.purple} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontSize: 16, fontWeight: "600", color: IOS.ink }} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={[kit.caption, { fontSize: 13, color: c.overtimeIfAssigned ? IOS.redText : IOS.secondary }]}>
                  {c.home ? `${c.home} · ` : ""}
                  {c.weekHours}h this week, all communities{c.overtimeIfAssigned ? ", would be overtime" : ""}
                </Text>
              </View>
              <Button small title="Assign" busy={busy === c.staffId} disabled={Boolean(busy)} onPress={() => assign(c)} />
            </View>
          ))}
        </Card>
      )}
    </View>
  );
}
