import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Action, Heading, Notice, Page, Panel } from "@/components/Ui";
import { useAuth } from "@/lib/auth";
import CoverageDemandEditor from "@/components/rota/CoverageDemandEditor";
import CoverageWeekResults from "@/components/rota/CoverageWeekResults";
import TeamManagement from "@/components/team/TeamManagement";

export default function RotaScreen() {
  const { user } = useAuth();
  const [view, setView] = useState<"home" | "demand" | "week" | "team">("home");
  const canBuild = user?.permissions.includes("build_rota") ?? false;
  const canManageContracts = user?.permissions.includes("manage_contracts") ?? false;

  return (
    <Page>
      {view === "team" ? (
        <TeamManagement onBack={() => setView("home")} />
      ) : view === "demand" ? (
        <CoverageDemandEditor onBack={() => setView("home")} />
      ) : view === "week" ? (
        <CoverageWeekResults onBack={() => setView("home")} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
          <Heading
            eyebrow="Phyllis Court Club"
            title="Rota"
            subtitle="Draft rota building and weekly cover review."
          />
          {canManageContracts && (
            <View style={{ marginHorizontal: 18 }}>
              <Panel>
                <Action
                  label="Manage team"
                  onPress={() => setView("team")}
                />
              </Panel>
            </View>
          )}
          {!canBuild ? (
            <View style={{ marginHorizontal: 18 }}>
              <Notice>
                Rota viewing is not included in this phase. Coverage planning is available to managers with rota-building access.
              </Notice>
            </View>
          ) : (
            <Panel>
              <Action
                label="Set coverage demand"
                onPress={() => setView("demand")}
              />
              <Action
                label="View weekly coverage"
                onPress={() => setView("week")}
                secondary
              />
              <Notice>
                Weekly coverage includes active Fixed and Short set shifts as custom cover. Standard patterns, leave, availability, and blocked days are not applied yet.
              </Notice>
            </Panel>
          )}
        </ScrollView>
      )}
    </Page>
  );
}
