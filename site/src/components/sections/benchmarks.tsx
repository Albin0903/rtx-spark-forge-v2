import { useState } from "react";
import { BarChart } from "@/components/bench/bar-chart";
import { ResultTable } from "@/components/bench/result-table";
import { Panel } from "@/components/shared/panel";
import { Section } from "@/components/shared/section";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Copy } from "@/content/types";
import { charts, measuredOn } from "@/data/results";
import { formatDate } from "@/lib/format";

export function Benchmarks({ copy }: { copy: Copy }) {
  const { bench, locale } = copy;
  const [view, setView] = useState("chart");

  return (
    <Section id="bench" index={2} caption={bench.caption} title={bench.title} lead={bench.lead(formatDate(measuredOn, locale))}>
      <Tabs defaultValue={charts[0].title} className="gap-4">
        <TabsList aria-label={bench.taskLabel} className="h-auto! w-full flex-col items-stretch md:w-fit md:flex-row">
          {charts.map((chart) => (
            <TabsTrigger key={chart.title} value={chart.title} className="min-h-8 px-3 whitespace-normal md:whitespace-nowrap">
              {bench.titles[chart.title] ?? chart.title}
            </TabsTrigger>
          ))}
        </TabsList>
        {charts.map((chart) => {
          const title = bench.titles[chart.title] ?? chart.title;
          return (
            <TabsContent key={chart.title} value={chart.title}>
              <Panel>
                <Tabs value={view} onValueChange={setView} className="gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold">{title}</h3>
                      <p className="caption-mono mt-1 text-muted-foreground">
                        {chart.unit} · {chart.lowerIsBetter ? bench.lower : bench.higher}
                      </p>
                    </div>
                    <TabsList aria-label={bench.viewLabel}>
                      <TabsTrigger value="chart" className="px-3">
                        {bench.chartView}
                      </TabsTrigger>
                      <TabsTrigger value="table" className="px-3">
                        {bench.tableView}
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <TabsContent value="chart">
                    <BarChart chart={chart} copy={copy} />
                  </TabsContent>
                  <TabsContent value="table">
                    <ResultTable chart={chart} label={title} copy={copy} />
                  </TabsContent>
                </Tabs>
              </Panel>
            </TabsContent>
          );
        })}
      </Tabs>
      <p className="mt-4 max-w-3xl text-sm text-muted-foreground">{bench.note}</p>
    </Section>
  );
}
