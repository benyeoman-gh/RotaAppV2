import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetCoverageWeekQueryKey,
  useBuildCoverageWeek,
  useAddManualCoverageSlot,
  useDeleteCoverageSlot,
  useGenerateCoverageWeek,
  useGetCoverageWeek,
  useGetRotaSettings,
  useUpdateCoverageSlot,
} from "@workspace/api-client-react";
import {
  Action,
  Busy,
  Field,
  Heading,
  Notice,
  Panel,
} from "@/components/Ui";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import RotaWeekReview from "@/components/rota/RotaWeekReview";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function mondayForToday(): string {
  const date = new Date();
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftWeek(dateOnly: string, days: number): string {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function isMondayDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    parsed.getUTCDay() === 1
  );
}

function formatHours(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function Selector({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: 44,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: active ? c.primary : c.border,
        backgroundColor: active ? c.primary : c.secondary,
        paddingHorizontal: 12,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: active ? c.primaryForeground : c.foreground, fontWeight: "700", fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const c = useColors();
  return (
    <View
      style={{
        flex: 1,
        minWidth: 92,
        backgroundColor: c.secondary,
        borderRadius: 10,
        padding: 12,
      }}
    >
      <Text style={{ color: c.mutedForeground, fontSize: 12, lineHeight: 17 }}>{label}</Text>
      <Text style={{ color: c.foreground, fontSize: 19, fontWeight: "700", marginTop: 3 }}>{value}</Text>
    </View>
  );
}

function StartCounts({
  rows,
}: {
  rows: Array<{ startTime: string; count: number }>;
}) {
  const c = useColors();
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={{ color: c.foreground, fontSize: 14, fontWeight: "700", marginBottom: 8 }}>
        Slots by start time
      </Text>
      {rows.length === 0 ? (
        <Text style={{ color: c.mutedForeground, fontSize: 14 }}>
          No saved shifts yet.
        </Text>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {rows.map((row) => (
            <View
              key={row.startTime}
              accessibilityLabel={`${row.startTime}: ${row.count} slots`}
              style={{
                minHeight: 38,
                borderRadius: 9,
                paddingHorizontal: 10,
                justifyContent: "center",
                backgroundColor: c.secondary,
              }}
            >
              <Text style={{ color: c.foreground, fontSize: 13, fontWeight: "700" }}>
                {row.startTime} · {row.count}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export default function CoverageWeekResults({
  onBack,
}: {
  onBack: () => void;
}) {
  const c = useColors();
  const queryClient = useQueryClient();
  const [weekStartDate, setWeekStartDate] = useState(mondayForToday());
  const [areaId, setAreaId] = useState("area-bar");
  const [weekday, setWeekday] = useState(1);
  const [newStartTime, setNewStartTime] = useState("07:00");
  const [slotStartTimes, setSlotStartTimes] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const validWeek = isMondayDate(weekStartDate);
  const query = useGetCoverageWeek(weekStartDate, {
    query: { enabled: validWeek },
  });
  const settingsQuery = useGetRotaSettings();
  const build = useBuildCoverageWeek();
  const generate = useGenerateCoverageWeek();
  const addSlot = useAddManualCoverageSlot();
  const updateSlot = useUpdateCoverageSlot();
  const deleteSlot = useDeleteCoverageSlot();
  const shiftLengthHours = settingsQuery.data?.shiftLengthHours ?? 8;

  useEffect(() => {
    const day = query.data?.areas
      .find((area) => area.areaId === areaId)
      ?.days.find((row) => row.weekday === weekday);
    if (day) setNewStartTime(day.opensAt);
  }, [query.data, areaId, weekday]);

  const week = query.data;
  const selectedArea = useMemo(
    () => week?.areas.find((area) => area.areaId === areaId) ?? week?.areas[0],
    [week, areaId],
  );
  const selectedDay = selectedArea?.days.find((day) => day.weekday === weekday);
  const isPublished = week?.status === "published";
  const isEditable = Boolean(week?.generated) && !isPublished;
  const key = getGetCoverageWeekQueryKey(weekStartDate);
  const currentMonday = mondayForToday();
  const weekOptions = [
    { label: "This week", date: currentMonday },
    { label: "Next week", date: shiftWeek(currentMonday, 7) },
    { label: "In two weeks", date: shiftWeek(currentMonday, 14) },
  ];

  const storeWeek = (data: typeof query.data) => {
    if (data) queryClient.setQueryData(key, data);
  };

  const calculate = async () => {
    if (!validWeek) return;
    setNotice("");
    try {
      storeWeek(await generate.mutateAsync({ weekStartDate }));
    } catch {
      setNotice("Coverage could not be calculated. Check the opening hours and try again.");
    }
  };

  const buildDraft = async () => {
    if (!validWeek || !week?.generated) return;
    setNotice("");
    try {
      storeWeek(await build.mutateAsync({ weekStartDate }));
    } catch {
      setNotice("The draft rota could not be built. Check the week and try again.");
    }
  };

  const addManual = async () => {
    if (!selectedDay) return;
    setNotice("");
    try {
      storeWeek(
        await addSlot.mutateAsync({
          weekStartDate,
          data: {
            areaId: selectedArea?.areaId ?? areaId,
            date: selectedDay.date,
            startTime: newStartTime,
          },
        }),
      );
    } catch {
      setNotice("Shift could not be added. Use a whole-hour start within the allowed range.");
    }
  };

  const saveSlotStart = async (slotId: string) => {
    setNotice("");
    try {
      storeWeek(
        await updateSlot.mutateAsync({
          slotId,
          data: { startTime: slotStartTimes[slotId] ?? "" },
        }),
      );
      setSlotStartTimes((current) => {
        const next = { ...current };
        delete next[slotId];
        return next;
      });
    } catch {
      setNotice("Shift start could not be changed. Use a whole-hour start within the allowed range.");
    }
  };

  const removeSlot = async (slotId: string) => {
    setNotice("");
    try {
      storeWeek(await deleteSlot.mutateAsync({ slotId }));
      setConfirmDeleteId(null);
    } catch {
      setNotice("Shift could not be deleted. Try again.");
    }
  };

  const latestStart = useMemo(() => {
    if (!selectedDay || selectedDay.closed) return "";
    const closeHour = Number(selectedDay.closesAt.slice(0, 2));
    return `${String(closeHour - shiftLengthHours).padStart(2, "0")}:00`;
  }, [selectedDay, shiftLengthHours]);

  return (
    <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 120 }}>
      <Heading
        eyebrow="Rota · Phase 3B-1"
        title="Weekly coverage"
        subtitle="Calculate coverage, build a draft rota, and review weekly hours."
      />
      <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
        <Action label="Back to Rota" onPress={onBack} secondary />
      </View>

      <Panel>
        <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700", marginBottom: 9 }}>
          Choose a week
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
          {weekOptions.map((option, index) => (
            <Selector
              key={option.date}
              label={`${option.label} · ${option.date.slice(5)}`}
              active={weekStartDate === option.date}
              testID={`coverage-week-${index}`}
              onPress={() => {
                setWeekStartDate(option.date);
                setNotice("");
              }}
            />
          ))}
        </View>
        <Field
          label="Week starts Monday"
          value={weekStartDate}
          onChangeText={(value) => {
            setWeekStartDate(value);
            setNotice("");
          }}
          placeholder="YYYY-MM-DD"
        />
        {!validWeek ? (
          <Notice error>Enter a valid Monday date in YYYY-MM-DD format.</Notice>
        ) : null}
        <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 4 }}>
          Each shift is {shiftLengthHours} paid hours. Paid breaks are informational only.
        </Text>
        <Action
          label={generate.isPending ? "Calculating…" : "Calculate coverage"}
          onPress={() => void calculate()}
          disabled={!validWeek || generate.isPending || isPublished}
          testID="calculate-coverage"
        />
        {week?.generated ? (
          <Action
            label={
              build.isPending
                ? "Building rota…"
                : week.rotaReview
                  ? "Rebuild draft rota"
                  : "Build rota"
            }
            onPress={() => void buildDraft()}
            disabled={!validWeek || build.isPending || generate.isPending || isPublished}
            testID="build-rota"
          />
        ) : null}
        {week?.rotaReview ? (
          <Text style={{ color: c.primary, fontSize: 13, lineHeight: 19, marginTop: 8 }}>
            Draft rota built. Rebuilding keeps set-shift ownership and manual slots.
          </Text>
        ) : null}
        {isPublished ? (
          <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 8 }}>
            This week is published and cannot be changed.
          </Text>
        ) : null}
        <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 9 }}>
          Recalculation replaces engine-generated slots only. Manual slots remain unchanged.
        </Text>
      </Panel>

      {query.isLoading && validWeek ? <Busy /> : null}
      {query.isError && validWeek ? (
        <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
          <Notice error actionLabel="Retry loading week" onAction={() => void query.refetch()}>
            Coverage results could not be loaded.
          </Notice>
        </View>
      ) : null}
      {settingsQuery.isError ? (
        <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
          <Notice error>Shift settings could not be loaded.</Notice>
        </View>
      ) : null}

      {week ? (
        <>
          {!week.generated ? (
            <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
              <Notice>
                No draft shifts have been generated for this week. The hourly results below show demand before coverage.
              </Notice>
            </View>
          ) : null}
          <Panel>
            <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "700", marginBottom: 12 }}>
              Week summary
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Metric label="Needed hours" value={formatHours(week.summary.neededHours)} />
              <Metric label="Rostered hours" value={formatHours(week.summary.rosteredHours)} />
              <Metric label="Efficiency" value={`${formatHours(week.summary.efficiencyPercent)}%`} />
              <Metric label="Shift slots" value={String(week.summary.slotCount)} />
            </View>
            <StartCounts rows={week.summary.startsByTime} />
          </Panel>

          <RotaWeekReview week={week} />

          <Panel>
            <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700", marginBottom: 10 }}>
              Area
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {week.areas.map((area) => (
                <Selector
                  key={area.areaId}
                  label={area.areaName}
                  active={area.areaId === areaId}
                  onPress={() => setAreaId(area.areaId)}
                />
              ))}
            </View>
            {selectedArea ? (
              <View style={{ marginTop: 14 }}>
                <Text style={{ color: c.foreground, fontSize: 16, fontWeight: "700", marginBottom: 9 }}>
                  {selectedArea.areaName} summary
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Metric label="Needed hours" value={formatHours(selectedArea.summary.neededHours)} />
                  <Metric label="Rostered hours" value={formatHours(selectedArea.summary.rosteredHours)} />
                  <Metric label="Efficiency" value={`${formatHours(selectedArea.summary.efficiencyPercent)}%`} />
                  <Metric label="Shift slots" value={String(selectedArea.summary.slotCount)} />
                </View>
                <StartCounts rows={selectedArea.summary.startsByTime} />
              </View>
            ) : null}
          </Panel>

          {selectedArea ? (
            <Panel>
              <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700", marginBottom: 10 }}>
                Day
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {selectedArea.days.map((day) => (
                  <Selector
                    key={day.date}
                    label={day.dayName.slice(0, 3)}
                    active={day.weekday === weekday}
                    onPress={() => {
                      setWeekday(day.weekday);
                      setConfirmDeleteId(null);
                    }}
                  />
                ))}
              </View>
            </Panel>
          ) : null}

          {selectedDay ? (
            <>
              <Panel>
                <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "700" }}>
                  {selectedDay.dayName}, {selectedDay.date}
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 14, marginTop: 4, marginBottom: 12 }}>
                  {selectedDay.closed
                    ? "Closed"
                    : `${selectedDay.opensAt}–${selectedDay.closesAt} · latest shift start ${latestStart}`}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Metric label="Needed hours" value={formatHours(selectedDay.summary.neededHours)} />
                  <Metric label="Rostered hours" value={formatHours(selectedDay.summary.rosteredHours)} />
                  <Metric label="Efficiency" value={`${formatHours(selectedDay.summary.efficiencyPercent)}%`} />
                  <Metric label="Shift slots" value={String(selectedDay.summary.slotCount)} />
                </View>
              </Panel>

              <Panel>
                <Text style={{ color: c.foreground, fontSize: 17, fontWeight: "700", marginBottom: 4 }}>
                  Hourly coverage
                </Text>
                <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginBottom: 12 }}>
                  Each line compares people needed with current shift cover.
                </Text>
                {selectedDay.hours.length === 0 ? (
                  <Notice>This day has no opening-hour demand rows.</Notice>
                ) : (
                  selectedDay.hours.map((hour) => {
                    const scale = Math.max(hour.demand, hour.covered, 1);
                    const statusColor =
                      hour.status === "short"
                        ? c.destructive
                        : hour.status === "extra"
                          ? c.highlight
                          : c.primary;
                    const statusLabel =
                      hour.short > 0
                        ? `Short ${hour.short}`
                        : hour.extra > 0
                          ? `Extra ${hour.extra}`
                          : "OK";
                    return (
                      <View
                        key={hour.hour}
                        style={{
                          paddingVertical: 10,
                          borderBottomWidth: 1,
                          borderBottomColor: c.border,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                          <Text style={{ width: 88, color: c.foreground, fontSize: 14, fontWeight: "700" }}>
                            {hour.startTime}–{hour.endTime}
                          </Text>
                          <Text style={{ flex: 1, color: c.mutedForeground, fontSize: 13 }}>
                            Need {hour.demand} · Cover {hour.covered}
                          </Text>
                          <Text style={{ color: statusColor, fontSize: 13, fontWeight: "700" }}>
                            {statusLabel}
                          </Text>
                        </View>
                        <View style={{ marginTop: 7, gap: 4 }}>
                          <View style={{ height: 6, borderRadius: 5, backgroundColor: c.muted }}>
                            <View style={{ height: 6, borderRadius: 5, width: `${Math.min(100, (hour.demand / scale) * 100)}%`, backgroundColor: c.primary }} />
                          </View>
                          <View style={{ height: 6, borderRadius: 5, backgroundColor: c.muted }}>
                            <View style={{ height: 6, borderRadius: 5, width: `${Math.min(100, (hour.covered / scale) * 100)}%`, backgroundColor: statusColor }} />
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
                <View style={{ flexDirection: "row", gap: 14, marginTop: 12, flexWrap: "wrap" }}>
                  <Text style={{ color: c.primary, fontSize: 12, fontWeight: "700" }}>Need</Text>
                  <Text style={{ color: c.primary, fontSize: 12, fontWeight: "700" }}>Cover · OK</Text>
                  <Text style={{ color: c.destructive, fontSize: 12, fontWeight: "700" }}>Short</Text>
                  <Text style={{ color: c.highlight, fontSize: 12, fontWeight: "700" }}>Extra</Text>
                </View>
              </Panel>

              <Panel>
                <Text style={{ color: c.foreground, fontSize: 17, fontWeight: "700" }}>
                  Shift slots
                </Text>
                {selectedDay.slots.length === 0 ? (
                  <Text style={{ color: c.mutedForeground, fontSize: 14, lineHeight: 20, marginTop: 8 }}>
                    No shifts are saved for this day.
                  </Text>
                ) : null}
                {selectedDay.slots.map((slot) => (
                  <View
                    key={slot.id}
                    style={{
                      paddingTop: 13,
                      paddingBottom: 14,
                      borderBottomWidth: 1,
                      borderBottomColor: c.border,
                    }}
                  >
                    <Text style={{ color: c.foreground, fontSize: 14, fontWeight: "700", marginBottom: 8 }}>
                      {slot.source === "engine" ? "Calculated" : slot.source === "manual" ? "Manual" : "Custom"} · {slot.startTime}–{slot.endTime}
                    </Text>
                    <Field
                      label="Start time"
                      value={slotStartTimes[slot.id] ?? slot.startTime}
                      onChangeText={(value) => setSlotStartTimes((current) => ({ ...current, [slot.id]: value }))}
                      placeholder="HH:00"
                    />
                    {isEditable ? (
                      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
                        <View style={{ flex: 1, minWidth: 130 }}>
                          <Action
                            label={updateSlot.isPending ? "Saving…" : "Save start"}
                            onPress={() => void saveSlotStart(slot.id)}
                            disabled={updateSlot.isPending}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 130 }}>
                          <Action
                            label="Delete shift"
                            onPress={() => setConfirmDeleteId(slot.id)}
                            secondary
                            disabled={deleteSlot.isPending}
                          />
                        </View>
                      </View>
                    ) : null}
                    {confirmDeleteId === slot.id ? (
                      <View style={{ marginTop: 10, padding: 12, borderRadius: 10, backgroundColor: c.secondary }}>
                        <Text style={{ color: c.foreground, fontSize: 14, lineHeight: 20 }}>
                          Delete this draft shift? You can add a replacement manually or recalculate engine shifts.
                        </Text>
                        <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                          <View style={{ flex: 1 }}>
                            <Action
                              label={deleteSlot.isPending ? "Deleting…" : "Confirm delete"}
                              onPress={() => void removeSlot(slot.id)}
                              disabled={deleteSlot.isPending}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Action label="Keep shift" onPress={() => setConfirmDeleteId(null)} secondary />
                          </View>
                        </View>
                      </View>
                    ) : null}
                  </View>
                ))}
              </Panel>

              {!selectedDay.closed && isEditable ? (
                <Panel>
                  <Text style={{ color: c.foreground, fontSize: 17, fontWeight: "700" }}>
                    Add a manual shift
                  </Text>
                  <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 12 }}>
                    Manual shifts stay in place if you calculate coverage again.
                  </Text>
                  <Field
                    label="Start time"
                    value={newStartTime}
                    onChangeText={setNewStartTime}
                    placeholder="HH:00"
                  />
                  <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19, marginTop: -7 }}>
                    Choose a whole-hour start from {selectedDay.opensAt} to {latestStart}.
                  </Text>
                  <Action
                    label={addSlot.isPending ? "Adding…" : "Add manual shift"}
                    onPress={() => void addManual()}
                    disabled={addSlot.isPending}
                  />
                </Panel>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}

      {!!notice ? (
        <View style={{ marginBottom: 12 }}>
          <Notice error>{notice}</Notice>
        </View>
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}
