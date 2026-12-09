import React from "react";
import { ScrollView, Text, View } from "react-native";
import type {
  CoverageSlot,
  CoverageWeek,
  RotaStaffHours,
} from "@workspace/api-client-react";
import { Panel } from "@/components/Ui";
import { useColors } from "@/hooks/useColors";

const GROUPS: Array<{
  key: NonNullable<CoverageSlot["teamGroup"]>;
  label: string;
  homeArea: string | null;
}> = [
  { key: "supervisors", label: "Supervisors", homeArea: null },
  {
    key: "restaurant_permanent",
    label: "Restaurant – Permanent",
    homeArea: "Restaurant",
  },
  {
    key: "restaurant_casual",
    label: "Restaurant – Casual",
    homeArea: "Restaurant",
  },
  { key: "bar", label: "Bar", homeArea: "Bar" },
];

const BAND_LEGEND = [
  { label: "Early", range: "07:00–08:30", token: "shiftEarly" },
  { label: "Mid", range: "09:00–11:30", token: "shiftMid" },
  { label: "Middle", range: "12:00–13:30", token: "shiftMiddle" },
  { label: "Late", range: "14:00–15:00", token: "shiftLate" },
] as const;

function bandFor(startTime: string) {
  const start = Number(startTime.slice(0, 2)) * 60 + Number(startTime.slice(3, 5));
  if (start <= 8 * 60 + 30) return BAND_LEGEND[0];
  if (start <= 11 * 60 + 30) return BAND_LEGEND[1];
  if (start <= 13 * 60 + 30) return BAND_LEGEND[2];
  return BAND_LEGEND[3];
}

function assignmentLabel(slot: CoverageSlot): string {
  switch (slot.assignmentReason) {
    case "set_shift":
      return "Set shift";
    case "supervisor_cover":
      return "Supervisor cover";
    case "usual_pattern":
      return "Usual pattern";
    case "contract_top_up":
      return "Contract top-up";
    case "surplus_contract":
      return "Surplus (contract)";
    default:
      return slot.source === "manual" ? "Placed by hand" : "Unassigned";
  }
}

function formatHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

function groupLabel(group: RotaStaffHours["teamGroup"]): string {
  return (
    GROUPS.find((item) => item.key === group)?.label ??
    (group === "other" ? "Other contracted staff" : "Staff")
  );
}

function statusLabel(status: RotaStaffHours["status"]): string {
  return status === "on_target"
    ? "On target"
    : status === "short"
      ? "Short"
      : "Over";
}

function statusColor(
  status: RotaStaffHours["status"],
  colors: ReturnType<typeof useColors>,
): string {
  if (status === "on_target") return colors.primary;
  if (status === "short") return colors.highlight;
  return colors.destructive;
}

export default function RotaWeekReview({ week }: { week: CoverageWeek }) {
  const c = useColors();
  const review = week.rotaReview;
  if (!review) return null;

  const days = week.areas[0]?.days ?? [];
  const slots = week.areas.flatMap((area) =>
    area.days.flatMap((day) => day.slots),
  );
  const hoursByGroup = new Map<string, RotaStaffHours[]>();
  for (const person of review.staffHours) {
    const group = groupLabel(person.teamGroup);
    hoursByGroup.set(group, [...(hoursByGroup.get(group) ?? []), person]);
  }
  for (const people of hoursByGroup.values()) {
    people.sort((left, right) => left.fullName.localeCompare(right.fullName));
  }

  return (
    <>
      <Panel>
        <Text style={{ color: c.foreground, fontSize: 19, fontWeight: "700" }}>
          Draft rota by team
        </Text>
        <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 5 }}>
          Review assigned shifts by day. Managers and casuals are not auto-assigned.
        </Text>
        <View
          accessibilityLabel="Shift start-time colour bands"
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }}
        >
          {BAND_LEGEND.map((band) => (
            <View
              key={band.label}
              style={{
                minHeight: 42,
                borderRadius: 9,
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderWidth: 1,
                borderColor: c.border,
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
              }}
            >
              <View
                accessibilityElementsHidden
                style={{
                  width: 7,
                  height: 24,
                  borderRadius: 4,
                  backgroundColor: c[band.token],
                }}
              />
              <View>
                <Text style={{ color: c.foreground, fontSize: 12, fontWeight: "700" }}>
                  {band.label}
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 11 }}>
                  {band.range}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </Panel>

      <Panel>
        <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "700", marginBottom: 10 }}>
          Team week
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator>
          <View style={{ flexDirection: "row", gap: 9, paddingBottom: 4 }}>
            {days.map((day) => {
              const daySlots = slots.filter((slot) => slot.date === day.date);
              const assignedPeople = new Set(
                daySlots.flatMap((slot) =>
                  slot.assignedUserId ? [slot.assignedUserId] : [],
                ),
              );
              return (
                <View
                  key={day.date}
                  style={{
                    width: 230,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: c.border,
                    backgroundColor: c.card,
                    padding: 12,
                  }}
                >
                  <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700" }}>
                    {day.dayName}
                  </Text>
                  <Text style={{ color: c.mutedForeground, fontSize: 12, marginTop: 2 }}>
                    {day.date} · {assignedPeople.size} people
                  </Text>

                  {GROUPS.map((group) => {
                    const groupSlots = daySlots.filter(
                      (slot) => slot.teamGroup === group.key && slot.assignedUserId,
                    );
                    const headcount = new Set(
                      groupSlots.map((slot) => slot.assignedUserId),
                    ).size;
                    return (
                      <View key={group.key} style={{ marginTop: 13 }}>
                        <Text style={{ color: c.foreground, fontSize: 12, fontWeight: "700" }}>
                          {group.label} · {headcount}
                        </Text>
                        {groupSlots.length === 0 ? (
                          <Text style={{ color: c.mutedForeground, fontSize: 12, marginTop: 4 }}>
                            No assigned shifts
                          </Text>
                        ) : (
                          groupSlots.map((slot) => {
                            const band = bandFor(slot.startTime);
                            const showArea =
                              group.homeArea === null ||
                              group.homeArea !== slot.areaName;
                            return (
                              <View
                                key={slot.id}
                                accessibilityLabel={`${slot.assignedUserName ?? "Staff"}, ${slot.startTime} to ${slot.endTime}, ${band.label}, ${assignmentLabel(slot)}`}
                                style={{
                                  marginTop: 6,
                                  padding: 8,
                                  borderRadius: 8,
                                  borderWidth: 1,
                                  borderLeftWidth: 4,
                                  borderColor: c.border,
                                  borderLeftColor: c[band.token],
                                  backgroundColor: c.background,
                                }}
                              >
                                <Text style={{ color: c.foreground, fontSize: 12, fontWeight: "700" }}>
                                  {slot.startTime}–{slot.endTime} · {slot.assignedUserName}
                                </Text>
                                {showArea ? (
                                  <Text style={{ color: c.mutedForeground, fontSize: 11, marginTop: 2 }}>
                                    {slot.areaName}
                                  </Text>
                                ) : null}
                                <Text style={{ color: c.mutedForeground, fontSize: 11, marginTop: 2 }}>
                                  {band.label} · {assignmentLabel(slot)}
                                </Text>
                              </View>
                            );
                          })
                        )}
                      </View>
                    );
                  })}

                  <View style={{ marginTop: 13, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.border }}>
                    <Text style={{ color: c.foreground, fontSize: 12, fontWeight: "700" }}>
                      Unfilled · {daySlots.filter((slot) => !slot.assignedUserId).length}
                    </Text>
                    {daySlots
                      .filter((slot) => !slot.assignedUserId)
                      .map((slot) => (
                        <Text
                          key={slot.id}
                          style={{ color: c.mutedForeground, fontSize: 11, marginTop: 4 }}
                        >
                          {slot.areaName} · {slot.startTime}–{slot.endTime}
                        </Text>
                      ))}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </Panel>

      <Panel>
        <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "700" }}>
          Hours check
        </Text>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <View style={{ flex: 1, backgroundColor: c.secondary, borderRadius: 10, padding: 11 }}>
            <Text style={{ color: c.mutedForeground, fontSize: 12 }}>Unfilled shifts</Text>
            <Text style={{ color: c.foreground, fontSize: 19, fontWeight: "700", marginTop: 3 }}>
              {review.unfilledCount}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: c.secondary, borderRadius: 10, padding: 11 }}>
            <Text style={{ color: c.mutedForeground, fontSize: 12 }}>Surplus shifts</Text>
            <Text style={{ color: c.foreground, fontSize: 19, fontWeight: "700", marginTop: 3 }}>
              {review.surplusCount}
            </Text>
          </View>
        </View>
        {[...hoursByGroup.entries()].map(([label, people]) => (
          <View key={label} style={{ marginTop: 16 }}>
            <Text style={{ color: c.foreground, fontSize: 14, fontWeight: "700", marginBottom: 4 }}>
              {label}
            </Text>
            {people.map((person) => (
              <View
                key={person.userId}
                accessibilityLabel={`${person.fullName}, ${formatHours(person.plannedHours)} of ${formatHours(person.contractedHours)} contracted hours, ${statusLabel(person.status)}`}
                style={{
                  minHeight: 45,
                  borderBottomWidth: 1,
                  borderBottomColor: c.border,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <Text style={{ flex: 1, color: c.foreground, fontSize: 13 }}>
                  {person.fullName}
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 12 }}>
                  {formatHours(person.plannedHours)} / {formatHours(person.contractedHours)} h
                </Text>
                <Text style={{ width: 78, textAlign: "right", color: statusColor(person.status, c), fontSize: 12, fontWeight: "700" }}>
                  {statusLabel(person.status)}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </Panel>

      {review.supervisorGaps.length > 0 ? (
        <Panel style={{ borderLeftWidth: 4, borderLeftColor: c.destructive }}>
          <Text style={{ color: c.destructive, fontSize: 16, fontWeight: "700" }}>
            Supervisor cover needed
          </Text>
          {review.supervisorGaps.map((gap) => (
            <Text
              key={`${gap.date}:${gap.areaId}`}
              style={{ color: c.foreground, fontSize: 13, lineHeight: 20, marginTop: 6 }}
            >
              {days.find((day) => day.date === gap.date)?.dayName ?? gap.date} · {gap.areaName}
            </Text>
          ))}
        </Panel>
      ) : (
        <Panel style={{ borderLeftWidth: 4, borderLeftColor: c.primary }}>
          <Text style={{ color: c.primary, fontSize: 14, fontWeight: "700" }}>
            Supervisor cover is assigned for every open area and day.
          </Text>
        </Panel>
      )}
    </>
  );
}
