import React, { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  getGetCoverageDemandQueryKey,
  useCopyCoverageDemand,
  useGetCoverageDemand,
  useListCoverageAreas,
  useSaveCoverageDemand,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Action,
  Busy,
  Field,
  Heading,
  Notice,
  Panel,
  SwitchRow,
} from "@/components/Ui";
import { useColors } from "@/hooks/useColors";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";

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

function isMondayDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value &&
    parsed.getUTCDay() === 1
  );
}

function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: 44,
        borderRadius: 10,
        paddingHorizontal: 12,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: selected ? c.primary : c.secondary,
        borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
      }}
    >
      <Text
        style={{
          color: selected ? c.primaryForeground : c.foreground,
          fontSize: 14,
          fontWeight: "700",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function CoverageDemandEditor({
  onBack,
}: {
  onBack: () => void;
}) {
  const c = useColors();
  const queryClient = useQueryClient();
  const areasQuery = useListCoverageAreas();
  const saveDemand = useSaveCoverageDemand();
  const copyDemand = useCopyCoverageDemand();
  const [areaId, setAreaId] = useState("area-bar");
  const [weekday, setWeekday] = useState(1);
  const [weekStartDate, setWeekStartDate] = useState(mondayForToday());
  const [editWeek, setEditWeek] = useState(false);
  const [values, setValues] = useState<Record<number, string>>({});
  const [targetDays, setTargetDays] = useState<number[]>([]);
  const [notice, setNotice] = useState("");

  const queryParams = useMemo(
    () => ({
      areaId,
      weekday,
      ...(editWeek && isMondayDate(weekStartDate)
        ? { weekStartDate }
        : {}),
    }),
    [areaId, weekday, editWeek, weekStartDate],
  );
  const demandQuery = useGetCoverageDemand(queryParams, {
    query: {
      enabled: !editWeek || isMondayDate(weekStartDate),
    },
  });

  useEffect(() => {
    if (!demandQuery.data) return;
    setValues(
      Object.fromEntries(
        demandQuery.data.hours.map((hour) => [
          hour.hour,
          String(hour.peopleNeeded),
        ]),
      ),
    );
  }, [demandQuery.data]);

  const areas = areasQuery.data ?? [
    { id: "area-bar", name: "Bar" },
    { id: "area-restaurant", name: "Restaurant" },
  ];
  const selectedArea = areas.find((area) => area.id === areaId);
  const hasWeekError = editWeek && !isMondayDate(weekStartDate);

  const setValue = (hour: number, value: string) => {
    setValues((current) => ({ ...current, [hour]: value }));
  };

  const persistCurrentDemand = async (): Promise<boolean> => {
    if (!demandQuery.data) return false;
    const hours = demandQuery.data.hours.map((hour) => {
      const value = Number(values[hour.hour]);
      return { hour: hour.hour, peopleNeeded: value };
    });
    if (
      hours.some(
        (row) =>
          !Number.isInteger(row.peopleNeeded) || row.peopleNeeded < 0,
      )
    ) {
      setNotice("Enter a whole number of people for every open hour.");
      return false;
    }
    try {
      await saveDemand.mutateAsync({
        data: {
          areaId,
          weekday,
          ...(editWeek ? { weekStartDate } : {}),
          hours,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getGetCoverageDemandQueryKey(),
      });
      return true;
    } catch {
      setNotice("Demand could not be saved. Check the values and try again.");
      return false;
    }
  };

  const save = async () => {
    const saved = await persistCurrentDemand();
    if (saved) {
      setNotice(editWeek ? "Week-specific demand saved." : "Default demand saved.");
    }
  };

  const copy = async () => {
    if (targetDays.length === 0) {
      setNotice("Select at least one weekday to receive this demand.");
      return;
    }
    const saved = await persistCurrentDemand();
    if (!saved) return;
    const copiedCount = targetDays.length;
    try {
      await copyDemand.mutateAsync({
        data: {
          areaId,
          sourceWeekday: weekday,
          targetWeekdays: targetDays,
          ...(editWeek ? { weekStartDate } : {}),
        },
      });
      setTargetDays([]);
      await queryClient.invalidateQueries({
        queryKey: getGetCoverageDemandQueryKey(),
      });
      setNotice(`Demand copied to ${copiedCount} weekday${copiedCount === 1 ? "" : "s"}.`);
    } catch {
      setNotice("Demand could not be copied. Check that each target day is open.");
    }
  };

  const toggleTargetDay = (day: number) => {
    setTargetDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort((a, b) => a - b),
    );
  };

  return (
    <KeyboardAwareScrollViewCompat contentContainerStyle={{ paddingBottom: 120 }}>
      <Heading
        eyebrow="Rota · Phase 3A"
        title="Coverage demand"
        subtitle="Set the number of people needed in each open hour."
      />
      <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
        <Action label="Back to Rota" onPress={onBack} secondary />
      </View>

      {areasQuery.isError ? (
        <View style={{ marginHorizontal: 18 }}>
          <Notice error>Coverage areas could not be loaded.</Notice>
        </View>
      ) : null}

      <Panel>
        <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700", marginBottom: 10 }}>
          Area
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {areas.map((area) => (
            <Chip
              key={area.id}
              label={area.name}
              selected={areaId === area.id}
              accessibilityLabel={`Select ${area.name}`}
              onPress={() => {
                setAreaId(area.id);
                setNotice("");
              }}
            />
          ))}
        </View>
      </Panel>

      <Panel>
        <Text style={{ color: c.foreground, fontSize: 15, fontWeight: "700", marginBottom: 10 }}>
          Weekday
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
          {DAYS.map((day, index) => (
            <Chip
              key={day}
              label={day.slice(0, 3)}
              selected={weekday === index + 1}
              accessibilityLabel={`Select ${day}`}
              onPress={() => {
                setWeekday(index + 1);
                setTargetDays([]);
                setNotice("");
              }}
            />
          ))}
        </View>
        <View style={{ marginTop: 12 }}>
          <SwitchRow
            label="Edit a specific week"
            value={editWeek}
            onChange={(value) => {
              setEditWeek(value);
              setNotice("");
            }}
          />
        </View>
        {editWeek ? (
          <View style={{ marginTop: 14 }}>
            <Field
              label="Week starts Monday"
              value={weekStartDate}
              onChangeText={setWeekStartDate}
              placeholder="YYYY-MM-DD"
            />
            <Text style={{ color: c.mutedForeground, fontSize: 13, lineHeight: 19 }}>
              Week-specific edits create overrides. Other weeks keep their defaults.
            </Text>
          </View>
        ) : null}
      </Panel>

      {hasWeekError ? (
        <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
          <Notice error>Enter a valid Monday date in YYYY-MM-DD format.</Notice>
        </View>
      ) : null}
      {demandQuery.isLoading && !hasWeekError ? <Busy /> : null}
      {demandQuery.isError && !hasWeekError ? (
        <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
          <Notice error actionLabel="Retry loading demand" onAction={() => void demandQuery.refetch()}>
            Hourly demand could not be loaded.
          </Notice>
        </View>
      ) : null}
      {demandQuery.data ? (
        <>
          <Panel>
            <Text style={{ color: c.foreground, fontSize: 18, fontWeight: "700", marginBottom: 4 }}>
              {selectedArea?.name ?? demandQuery.data.areaName} · {DAYS[weekday - 1]}
            </Text>
            <Text style={{ color: c.mutedForeground, fontSize: 14, marginBottom: 14 }}>
              {demandQuery.data.closed
                ? "This area is closed on this day."
                : `${demandQuery.data.opensAt}–${demandQuery.data.closesAt} · ${editWeek && demandQuery.data.source === "override" ? "Week override" : "Default demand"}`}
            </Text>
            {demandQuery.data.closed ? (
              <Notice>Closed days do not have hourly demand values.</Notice>
            ) : (
              demandQuery.data.hours.map((hour) => (
                <View
                  key={hour.hour}
                  style={{
                    minHeight: 56,
                    borderBottomWidth: 1,
                    borderBottomColor: c.border,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <Text style={{ flex: 1, color: c.foreground, fontSize: 15, fontWeight: "600" }}>
                    {hour.startTime}–{hour.endTime}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Decrease demand for ${hour.startTime}`}
                    onPress={() =>
                      setValue(
                        hour.hour,
                        String(Math.max(0, Number(values[hour.hour] ?? "0") - 1)),
                      )
                    }
                    style={{
                      minWidth: 44,
                      minHeight: 44,
                      borderRadius: 9,
                      backgroundColor: c.secondary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: c.foreground, fontSize: 22, fontWeight: "700" }}>−</Text>
                  </Pressable>
                  <Text
                    accessibilityLabel={`${values[hour.hour] ?? "0"} people needed`}
                    style={{ minWidth: 30, textAlign: "center", color: c.foreground, fontSize: 18, fontWeight: "700" }}
                  >
                    {values[hour.hour] ?? "0"}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Increase demand for ${hour.startTime}`}
                    onPress={() =>
                      setValue(
                        hour.hour,
                        String(Number(values[hour.hour] ?? "0") + 1),
                      )
                    }
                    style={{
                      minWidth: 44,
                      minHeight: 44,
                      borderRadius: 9,
                      backgroundColor: c.secondary,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: c.foreground, fontSize: 22, fontWeight: "700" }}>+</Text>
                  </Pressable>
                </View>
              ))
            )}
            {!demandQuery.data.closed ? (
              <Action
                label={saveDemand.isPending ? "Saving…" : "Save demand"}
                onPress={() => void save()}
                disabled={saveDemand.isPending}
              />
            ) : null}
          </Panel>

          {!demandQuery.data.closed ? (
            <Panel>
              <Text style={{ color: c.foreground, fontSize: 17, fontWeight: "700" }}>
                Copy this weekday
              </Text>
              <Text style={{ color: c.mutedForeground, fontSize: 14, lineHeight: 20, marginTop: 5, marginBottom: 12 }}>
                Select target weekdays. Their values will be replaced with this day’s hourly demand.
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {DAYS.map((day, index) =>
                  index + 1 === weekday ? null : (
                    <Chip
                      key={day}
                      label={day.slice(0, 3)}
                      selected={targetDays.includes(index + 1)}
                      accessibilityLabel={`${targetDays.includes(index + 1) ? "Remove" : "Copy to"} ${day}`}
                      onPress={() => toggleTargetDay(index + 1)}
                    />
                  ),
                )}
              </View>
              <Action
                label={copyDemand.isPending ? "Copying…" : "Copy to selected days"}
                onPress={() => void copy()}
                disabled={copyDemand.isPending}
              />
            </Panel>
          ) : null}
        </>
      ) : null}

      {!!notice ? (
        <View style={{ marginBottom: 12 }}>
          <Notice error={notice.toLowerCase().includes("could not")}>{notice}</Notice>
        </View>
      ) : null}
    </KeyboardAwareScrollViewCompat>
  );
}
