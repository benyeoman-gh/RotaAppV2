import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { useListTeamMembers } from "@workspace/api-client-react";
import type { TeamMember } from "@workspace/api-client-react";
import {
  Action,
  Busy,
  Field,
  Heading,
  Notice,
  Panel,
  RowButton,
} from "@/components/Ui";
import { KeyboardAwareScrollViewCompat } from "@/components/KeyboardAwareScrollViewCompat";
import { useColors } from "@/hooks/useColors";
import { ChoiceChips } from "./ChoiceChips";
import StaffEditor from "./StaffEditor";

const groupOrder = [
  "Managers",
  "Supervisors",
  "Restaurant – Permanent",
  "Restaurant – Casual",
  "Bar",
  "Other",
];

function groupFor(member: TeamMember): string {
  if (member.roles.includes("Manager")) return "Managers";
  if (member.roles.includes("Supervisor")) return "Supervisors";
  if (member.homeAreaName === "Restaurant") {
    return member.contractType === "contracted"
      ? "Restaurant – Permanent"
      : "Restaurant – Casual";
  }
  if (member.homeAreaName === "Bar") return "Bar";
  return "Other";
}

function memberSummary(member: TeamMember): string {
  const contract =
    member.contractType === "contracted"
      ? `Contracted · ${member.contractedHoursPerWeek ?? "Not set"} h/week`
      : "Casual · 0-hour";
  const shiftType =
    member.shiftType === "fixed"
      ? "Fixed shifts"
      : member.shiftType === "short"
        ? "Short shifts"
        : "Standard";
  return `${contract} · ${shiftType}`;
}

export default function TeamManagement({
  onBack,
}: {
  onBack: () => void;
}) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  if (selectedUserId) {
    return (
      <StaffEditor
        key={selectedUserId}
        userId={selectedUserId}
        onBack={() => setSelectedUserId(null)}
      />
    );
  }
  return (
    <TeamList
      onBack={onBack}
      onSelect={(userId) => setSelectedUserId(userId)}
    />
  );
}

function TeamList({
  onBack,
  onSelect,
}: {
  onBack: () => void;
  onSelect: (userId: string) => void;
}) {
  const colors = useColors();
  const query = useListTeamMembers();
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("All");
  const [contractFilter, setContractFilter] = useState("all");
  const [shiftFilter, setShiftFilter] = useState("all");

  const filtered = useMemo(() => {
    const searchValue = search.trim().toLowerCase();
    return (query.data ?? []).filter((member) => {
      const group = groupFor(member);
      return (
        (!searchValue ||
          member.fullName.toLowerCase().includes(searchValue) ||
          member.email.toLowerCase().includes(searchValue)) &&
        (groupFilter === "All" || group === groupFilter) &&
        (contractFilter === "all" || member.contractType === contractFilter) &&
        (shiftFilter === "all" || member.shiftType === shiftFilter)
      );
    });
  }, [query.data, search, groupFilter, contractFilter, shiftFilter]);

  const groups = groupOrder
    .map((name) => ({
      name,
      members: filtered.filter((member) => groupFor(member) === name),
    }))
    .filter((group) => group.members.length > 0);

  return (
    <KeyboardAwareScrollViewCompat
      contentContainerStyle={{ paddingBottom: 120 }}
      keyboardShouldPersistTaps="handled"
    >
      <Heading
        eyebrow="Staff management"
        title="Team"
        subtitle="Search active staff and filter by team, contract, or shift type."
      />
      <View style={{ marginHorizontal: 18, marginBottom: 12 }}>
        <Action label="Back to Rota" onPress={onBack} secondary />
      </View>
      <View style={{ paddingHorizontal: 18 }}>
        <Field
          label="Search staff"
          value={search}
          onChangeText={setSearch}
          placeholder="Name or email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
          Team
        </Text>
        <ChoiceChips
          selected={groupFilter}
          onSelect={setGroupFilter}
          options={[
            { value: "All", label: "All" },
            { value: "Managers", label: "Managers" },
            { value: "Supervisors", label: "Supervisors" },
            { value: "Restaurant – Permanent", label: "Restaurant permanent" },
            { value: "Restaurant – Casual", label: "Restaurant casual" },
            { value: "Bar", label: "Bar" },
            { value: "Other", label: "Other" },
          ]}
        />
        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
          Contract
        </Text>
        <ChoiceChips
          selected={contractFilter}
          onSelect={setContractFilter}
          options={[
            { value: "all", label: "Any" },
            { value: "contracted", label: "Contracted" },
            { value: "casual", label: "Casual" },
          ]}
        />
        <Text style={{ color: colors.foreground, fontWeight: "700", marginBottom: 8 }}>
          Shift type
        </Text>
        <ChoiceChips
          selected={shiftFilter}
          onSelect={setShiftFilter}
          options={[
            { value: "all", label: "Any" },
            { value: "standard", label: "Standard" },
            { value: "fixed", label: "Fixed" },
            { value: "short", label: "Short" },
          ]}
        />
      </View>
      {query.isLoading && <Busy />}
      {query.isError && (
        <View style={{ marginHorizontal: 18 }}>
          <Notice
            error
            actionLabel="Retry loading the team"
            onAction={() => {
              void query.refetch();
            }}
          >
            The team could not be loaded.
          </Notice>
        </View>
      )}
      {query.data && groups.length === 0 && (
        <View style={{ marginHorizontal: 18 }}>
          <Notice>No staff match these search and filter settings.</Notice>
        </View>
      )}
      {groups.map((group) => (
        <View key={group.name} style={{ marginBottom: 12 }}>
          <Text
            accessibilityRole="header"
            style={{
              color: colors.primary,
              fontSize: 13,
              fontWeight: "800",
              letterSpacing: 1,
              marginHorizontal: 22,
              marginBottom: 8,
            }}
          >
            {group.name.toUpperCase()} · {group.members.length}
          </Text>
          <Panel style={{ padding: 0, overflow: "hidden" }}>
            {group.members.map((member) => (
              <RowButton
                key={member.userId}
                label={member.fullName}
                detail={`${memberSummary(member)}\n${member.email}`}
                onPress={() => onSelect(member.userId)}
              />
            ))}
          </Panel>
        </View>
      ))}
    </KeyboardAwareScrollViewCompat>
  );
}
