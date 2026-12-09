import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetTeamMemberQueryKey,
  getListTeamMembersQueryKey,
  useGetTeamMember,
  useListTeamAreas,
  useReplaceSetShifts,
  useReplaceUsualPatterns,
  useUpdateTeamMember,
} from "@workspace/api-client-react";
import type {
  SetShiftInput,
  StaffProfile,
  UsualPatternInput,
} from "@workspace/api-client-react";
import {
  Action,
  Busy,
  Field,
  Heading,
  Notice,
  Panel,
  SwitchRow,
} from "@/components/Ui";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useColors } from "@/hooks/useColors";
import { ChoiceChips } from "./ChoiceChips";

const weekdays = [
  { value: "1", label: "Mon" },
  { value: "2", label: "Tue" },
  { value: "3", label: "Wed" },
  { value: "4", label: "Thu" },
  { value: "5", label: "Fri" },
  { value: "6", label: "Sat" },
  { value: "7", label: "Sun" },
];

function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data?: { error?: unknown } }).data;
    if (typeof data?.error === "string") return data.error;
  }
  return fallback;
}

function hoursBetween(startTime: string, endTime: string): number {
  const parse = (time: string) => {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const start = parse(startTime);
  const end = parse(endTime);
  return start === null || end === null || end <= start ? 0 : (end - start) / 60;
}

function hoursLabel(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function endAfterEightHours(startTime: string): string {
  const match = /^([01]\d|2[0-3]):00$/.exec(startTime);
  if (!match) return "—";
  return `${String(Number(match[1]) + 8).padStart(2, "0")}:00`;
}

export default function StaffEditor({
  userId,
  onBack,
}: {
  userId: string;
  onBack: () => void;
}) {
  const colors = useColors();
  const client = useQueryClient();
  const profile = useGetTeamMember(userId);
  const areas = useListTeamAreas();
  const updateProfile = useUpdateTeamMember();
  const updateSetShifts = useReplaceSetShifts();
  const updatePatterns = useReplaceUsualPatterns();
  const [contractType, setContractType] = useState<"contracted" | "casual">("contracted");
  const [contractHours, setContractHours] = useState("");
  const [overtimeEntitled, setOvertimeEntitled] = useState(false);
  const [under18, setUnder18] = useState(false);
  const [homeAreaId, setHomeAreaId] = useState("");
  const [approvedAreaIds, setApprovedAreaIds] = useState<string[]>([]);
  const [shiftType, setShiftType] = useState<"standard" | "fixed" | "short">("standard");
  const [setShifts, setSetShifts] = useState<SetShiftInput[]>([]);
  const [patterns, setPatterns] = useState<UsualPatternInput[]>([]);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const profileData = profile.data;
  const approvedAreasKey =
    profileData?.approvedAreas
      .filter((area) => !area.retired)
      .map((area) => area.id)
      .join("|") ?? "";
  const rolesKey = profileData?.roles.join("|") ?? "";
  const setShiftsKey = profileData ? JSON.stringify(profileData.setShifts) : "";
  const patternsKey = profileData ? JSON.stringify(profileData.usualPatterns) : "";
  const allAreas = useMemo(
    () => (areas.data ?? []).filter((area) => !area.retired),
    [areas.data],
  );

  useEffect(() => {
    const data = profileData;
    if (!data) return;
    setContractType(data.contractType);
    setContractHours(
      data.contractedHoursPerWeek == null
        ? ""
        : String(data.contractedHoursPerWeek),
    );
    setOvertimeEntitled(data.overtimeEntitled);
    setUnder18(data.under18);
    setHomeAreaId(data.homeAreaId ?? "");
    setApprovedAreaIds(
      data.approvedAreas.filter((area) => !area.retired).map((area) => area.id),
    );
    setShiftType(data.shiftType);
    setMessage("");
    setMessageIsError(false);
  }, [
    profileData?.contractType,
    profileData?.contractedHoursPerWeek,
    profileData?.overtimeEntitled,
    profileData?.under18,
    profileData?.homeAreaId,
    profileData?.shiftType,
    approvedAreasKey,
    rolesKey,
  ]);

  useEffect(() => {
    if (!profileData) return;
    setSetShifts(
      profileData.setShifts.map(({ weekday, startTime, endTime, areaId }) => ({
        weekday,
        startTime,
        endTime,
        areaId,
      })),
    );
  }, [setShiftsKey]);

  useEffect(() => {
    if (!profileData) return;
    setPatterns(
      profileData.usualPatterns.map(({ weekday, startTime, areaId }) => ({
        weekday,
        startTime,
        areaId,
      })),
    );
  }, [patternsKey]);

  const manager = profile.data?.roles.includes("Manager") ?? false;
  const savedApprovedAreaIds =
    profileData?.approvedAreas
      .filter((area) => !area.retired)
      .map((area) => area.id) ?? [];
  const availableAreas = allAreas.filter((area) =>
    savedApprovedAreaIds.includes(area.id),
  );
  const homeTeamOptions = allAreas
    .filter((area) => area.name === "Restaurant" || area.name === "Bar")
    .map((area) => ({ value: area.id, label: area.name }));
  const setShiftHours = setShifts.reduce(
    (sum, row) => sum + hoursBetween(row.startTime, row.endTime),
    0,
  );
  const patternHours = patterns.length * 8;
  const contractedHours =
    contractType === "contracted" && contractHours.trim()
      ? Number(contractHours)
      : null;

  const refreshAfterSave = (updated: StaffProfile) => {
    client.setQueryData(getGetTeamMemberQueryKey(userId), updated);
    void client.invalidateQueries({ queryKey: getListTeamMembersQueryKey() });
  };

  const saveEmployment = async () => {
    setMessage("");
    setMessageIsError(false);
    if (contractType === "contracted" && (!contractedHours || contractedHours <= 0)) {
      setMessage("Enter contracted hours greater than zero.");
      setMessageIsError(true);
      return;
    }
    if (approvedAreaIds.length === 0) {
      setMessage("Select at least one approved area.");
      setMessageIsError(true);
      return;
    }
    if (!manager && !homeAreaId) {
      setMessage("Choose a Restaurant or Bar home team.");
      setMessageIsError(true);
      return;
    }
    try {
      const updated = await updateProfile.mutateAsync({
        userId,
        data: {
          contractType: manager ? "contracted" : contractType,
          contractedHoursPerWeek: manager
            ? 40
            : contractType === "casual"
              ? null
              : contractedHours,
          overtimeEntitled: manager ? false : overtimeEntitled,
          under18,
          homeAreaId: homeAreaId || null,
          approvedAreaIds,
          shiftType: manager ? "standard" : shiftType,
        },
      });
      refreshAfterSave(updated);
      setMessage("Employment details saved.");
    } catch (error) {
      setMessage(errorMessage(error, "Employment details could not be saved."));
      setMessageIsError(true);
    }
  };

  const saveSetShifts = async () => {
    setMessage("");
    setMessageIsError(false);
    try {
      const updated = await updateSetShifts.mutateAsync({
        userId,
        data: { shifts: setShifts },
      });
      refreshAfterSave(updated);
      setMessage("Set shifts saved.");
    } catch (error) {
      setMessage(errorMessage(error, "Set shifts could not be saved."));
      setMessageIsError(true);
    }
  };

  const savePatterns = async () => {
    setMessage("");
    setMessageIsError(false);
    try {
      const updated = await updatePatterns.mutateAsync({
        userId,
        data: { patterns },
      });
      refreshAfterSave(updated);
      setMessage("Usual patterns saved.");
    } catch (error) {
      setMessage(errorMessage(error, "Usual patterns could not be saved."));
      setMessageIsError(true);
    }
  };

  const addSetShift = () => {
    const usedDays = new Set(setShifts.map((row) => row.weekday));
    const weekday = [1, 2, 3, 4, 5, 6, 7].find((day) => !usedDays.has(day)) ?? 1;
    setSetShifts((rows) => [
      ...rows,
      {
        weekday,
        startTime: shiftType === "short" ? "12:00" : "08:00",
        endTime: shiftType === "short" ? "16:00" : "13:00",
        areaId:
          (profileData?.homeAreaId &&
          savedApprovedAreaIds.includes(profileData.homeAreaId)
            ? profileData.homeAreaId
            : savedApprovedAreaIds[0]) ?? "",
      },
    ]);
  };

  const addPattern = () => {
    const usedDays = new Set(patterns.map((row) => row.weekday));
    const weekday = [1, 2, 3, 4, 5, 6, 7].find((day) => !usedDays.has(day)) ?? 1;
    setPatterns((rows) => [
      ...rows,
      {
        weekday,
        startTime: "07:00",
        areaId:
          (profileData?.homeAreaId &&
          savedApprovedAreaIds.includes(profileData.homeAreaId)
            ? profileData.homeAreaId
            : savedApprovedAreaIds[0]) ?? "",
      },
    ]);
  };

  if (profile.isLoading) return <Busy />;
  if (profile.isError || !profile.data) {
    return (
      <View style={{ marginHorizontal: 18 }}>
        <Notice
          error
          actionLabel="Retry loading staff record"
          onAction={() => {
            void profile.refetch();
          }}
        >
          Staff details could not be loaded.
        </Notice>
        <Action label="Back to team" onPress={onBack} secondary />
      </View>
    );
  }

  const member = profile.data;
  const displayContractHours =
    manager || contractType === "contracted" ? (manager ? 40 : contractedHours) : null;
  const scheduleConfigurationMatches =
    member.shiftType === shiftType && member.contractType === contractType;

  return (
    <KeyboardAwareScrollViewCompat
      contentContainerStyle={{ paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
    >
      <Heading
        eyebrow="Staff record"
        title={member.fullName}
        subtitle={`${member.email} · ${member.roles.join(", ") || "No roles"}`}
      />
      <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
        <Action label="Back to team" onPress={onBack} secondary />
      </View>
      {!!message && (
        <View style={{ marginBottom: 12 }}>
          <Notice error={messageIsError}>{message}</Notice>
        </View>
      )}
      {manager && (
        <View style={{ marginBottom: 12 }}>
          <Notice>Managers are not counted in coverage or hours checks.</Notice>
        </View>
      )}
      <Panel>
        <Text style={{ color: colors.primary, fontWeight: "800", letterSpacing: 1, marginBottom: 12 }}>
          EMPLOYMENT
        </Text>
        {areas.isLoading && <Busy />}
        {areas.isError && (
          <Notice
            error
            actionLabel="Retry loading areas"
            onAction={() => {
              void areas.refetch();
            }}
          >
            Available areas could not be loaded.
          </Notice>
        )}
        {!manager ? (
          <>
            <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
              Contract type
            </Text>
            <ChoiceChips
              selected={contractType}
              onSelect={(value) => setContractType(value as "contracted" | "casual")}
              options={[
                { value: "contracted", label: "Contracted" },
                { value: "casual", label: "Casual · 0-hour" },
              ]}
            />
            {contractType === "contracted" && (
              <>
                <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
                  Quick-pick contracted hours
                </Text>
                <ChoiceChips
                  selected={contractHours}
                  onSelect={setContractHours}
                  options={[
                    { value: "24", label: "24 h" },
                    { value: "32", label: "32 h" },
                    { value: "40", label: "40 h" },
                  ]}
                />
                <Field
                  label="Contracted hours per week"
                  value={contractHours}
                  onChangeText={setContractHours}
                  placeholder="Type any number, e.g. 12"
                  keyboardType="numeric"
                />
              </>
            )}
            <SwitchRow
              label="Overtime entitled"
              value={overtimeEntitled}
              onChange={setOvertimeEntitled}
            />
          </>
        ) : (
          <>
            <Field label="Contract type" value="Contracted" editable={false} />
            <Field label="Contracted hours per week" value="40" editable={false} />
            <Field label="Overtime entitled" value="No" editable={false} />
          </>
        )}
        <SwitchRow label="Under 18" value={under18} onChange={setUnder18} />

        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8, marginTop: 10 }}>
          Home team
        </Text>
        <ChoiceChips
          selected={homeAreaId}
          onSelect={setHomeAreaId}
          options={homeTeamOptions}
        />
        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
          Approved areas
        </Text>
        {allAreas.map((area) => {
          const selected = approvedAreaIds.includes(area.id);
          return (
            <Pressable
              key={area.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${area.name} approved area`}
              onPress={() =>
                setApprovedAreaIds((ids) =>
                  selected
                    ? ids.filter((id) => id !== area.id)
                    : [...ids, area.id],
                )
              }
              style={{
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottomWidth: 1,
                borderBottomColor: colors.border,
              }}
            >
              <Text style={{ color: colors.foreground, fontSize: 15 }}>{area.name}</Text>
              <Text style={{ color: selected ? colors.primary : colors.mutedForeground, fontWeight: "800" }}>
                {selected ? "Approved" : "Not approved"}
              </Text>
            </Pressable>
          );
        })}

        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8, marginTop: 16 }}>
          Shift type
        </Text>
        {!manager ? (
          <ChoiceChips
            selected={shiftType}
            onSelect={(value) => setShiftType(value as "standard" | "fixed" | "short")}
            options={[
              { value: "standard", label: "Standard" },
              { value: "fixed", label: "Fixed shifts" },
              { value: "short", label: "Short shifts" },
            ]}
          />
        ) : (
          <Field label="Shift type" value="Standard" editable={false} />
        )}
        <Action
          label={updateProfile.isPending ? "Saving…" : "Save employment details"}
          onPress={saveEmployment}
          disabled={updateProfile.isPending}
        />
      </Panel>

      {!manager && (shiftType === "fixed" || shiftType === "short") && (
        <Panel>
          <Text style={{ color: colors.primary, fontWeight: "800", letterSpacing: 1, marginBottom: 8 }}>
            SET SHIFTS
          </Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 21, marginBottom: 12 }}>
            {shiftType === "short"
              ? "Short shifts must last 3–4 hours. Times can start or finish on the hour or half hour."
              : "Fixed shifts can last up to 8 hours. Times can start or finish on the hour or half hour."}
          </Text>
          <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 12 }}>
            Set shifts total: {hoursLabel(setShiftHours)}
            {displayContractHours == null
              ? " hours · casual contract"
              : ` of ${hoursLabel(displayContractHours)} contracted hours`}
          </Text>
          {!scheduleConfigurationMatches && (
            <Notice>Save employment details before saving set shifts for this shift type.</Notice>
          )}
          {setShifts.map((row, index) => (
            <Panel key={`set-${index}`} style={{ marginHorizontal: 0, padding: 12 }}>
              <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
                Shift {index + 1}
              </Text>
              <ChoiceChips
                selected={String(row.weekday)}
                onSelect={(value) =>
                  setSetShifts((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, weekday: Number(value) } : item,
                    ),
                  )
                }
                options={weekdays}
              />
              <Field
                label="Start time"
                value={row.startTime}
                onChangeText={(value) =>
                  setSetShifts((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, startTime: value } : item,
                    ),
                  )
                }
                placeholder="08:00"
              />
              <Field
                label="End time"
                value={row.endTime}
                onChangeText={(value) =>
                  setSetShifts((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, endTime: value } : item,
                    ),
                  )
                }
                placeholder="13:00"
              />
              <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
                Area
              </Text>
              <ChoiceChips
                selected={row.areaId}
                onSelect={(areaId) =>
                  setSetShifts((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, areaId } : item,
                    ),
                  )
                }
                options={availableAreas.map((area) => ({
                  value: area.id,
                  label: area.name,
                }))}
              />
              <RemoveRow
                label={`Remove shift ${index + 1}`}
                onPress={() =>
                  setSetShifts((current) =>
                    current.filter((_, rowIndex) => rowIndex !== index),
                  )
                }
              />
            </Panel>
          ))}
          {!availableAreas.length && (
            <Notice error>Select an approved area before adding set shifts.</Notice>
          )}
          <Action label="Add set shift" onPress={addSetShift} secondary disabled={!availableAreas.length} />
          <Action
            label={updateSetShifts.isPending ? "Saving…" : "Save set shifts"}
            onPress={saveSetShifts}
            disabled={updateSetShifts.isPending || areas.isLoading || !scheduleConfigurationMatches}
          />
        </Panel>
      )}

      {!manager && shiftType === "standard" && contractType === "contracted" && (
        <Panel>
          <Text style={{ color: colors.primary, fontWeight: "800", letterSpacing: 1, marginBottom: 8 }}>
            USUAL PATTERN
          </Text>
          <Text style={{ color: colors.mutedForeground, fontSize: 14, lineHeight: 21, marginBottom: 12 }}>
            Each shift is 8 hours. Starts are 07:00–15:00 Monday to Saturday and 07:00–12:00 Sunday, with 11 hours' rest between consecutive days.
          </Text>
          <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 12 }}>
            Pattern total: {hoursLabel(patternHours)} of {displayContractHours == null ? "not set" : hoursLabel(displayContractHours)} contracted hours
          </Text>
          {!scheduleConfigurationMatches && (
            <Notice>Save employment details before saving a pattern for this contract type.</Notice>
          )}
          {patterns.map((row, index) => (
            <Panel key={`pattern-${index}`} style={{ marginHorizontal: 0, padding: 12 }}>
              <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
                Shift {index + 1} · ends {endAfterEightHours(row.startTime)}
              </Text>
              <ChoiceChips
                selected={String(row.weekday)}
                onSelect={(value) =>
                  setPatterns((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, weekday: Number(value) } : item,
                    ),
                  )
                }
                options={weekdays}
              />
              <Field
                label="Start time"
                value={row.startTime}
                onChangeText={(value) =>
                  setPatterns((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, startTime: value } : item,
                    ),
                  )
                }
                placeholder="07:00"
              />
              <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
                Area
              </Text>
              <ChoiceChips
                selected={row.areaId}
                onSelect={(areaId) =>
                  setPatterns((current) =>
                    current.map((item, rowIndex) =>
                      rowIndex === index ? { ...item, areaId } : item,
                    ),
                  )
                }
                options={availableAreas.map((area) => ({
                  value: area.id,
                  label: area.name,
                }))}
              />
              <RemoveRow
                label={`Remove pattern ${index + 1}`}
                onPress={() =>
                  setPatterns((current) =>
                    current.filter((_, rowIndex) => rowIndex !== index),
                  )
                }
              />
            </Panel>
          ))}
          {!availableAreas.length && (
            <Notice error>Select an approved area before adding usual patterns.</Notice>
          )}
          <Action label="Add pattern" onPress={addPattern} secondary disabled={!availableAreas.length || patterns.length >= 5} />
          <Action
            label={updatePatterns.isPending ? "Saving…" : "Save usual pattern"}
            onPress={savePatterns}
            disabled={updatePatterns.isPending || areas.isLoading || !scheduleConfigurationMatches}
          />
        </Panel>
      )}
    </KeyboardAwareScrollViewCompat>
  );
}

function RemoveRow({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start", paddingHorizontal: 8 }}
    >
      <Text style={{ color: colors.destructive, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}
