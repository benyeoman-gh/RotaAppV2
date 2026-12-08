import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { Action, Heading, Notice, Page, Panel } from "@/components/Ui";
import { useAuth } from "@/lib/auth";
import CoverageDemandEditor from "@/components/rota/CoverageDemandEditor";
import CoverageWeekResults from "@/components/rota/CoverageWeekResults";

export default function RotaScreen() {
  const { user } = useAuth();
  const [view, setView] = useState<"home" | "demand" | "week">("home");
  const canBuild = user?.permissions.includes("build_rota") ?? false;

  return (
    <Page>
      {view === "demand" ? (
        <CoverageDemandEditor onBack={() => setView("home")} />
      ) : view === "week" ? (
        <CoverageWeekResults onBack={() => setView("home")} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
          <Heading
            eyebrow="Phyllis Court Club"
            title="Rota"
            subtitle="Phase 3A coverage planning tools."
          />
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
                Weekly calculations use zero custom-shift cover until usual patterns, leave, availability, and blocked days are available.
              </Notice>
            </Panel>
          )}
        </ScrollView>
      )}
    </Page>
  );
}
