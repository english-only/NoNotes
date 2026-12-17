/**
 * Minimal Apache ECharts entry point for the Insights metric detail route.
 *
 * Imported only via dynamic `import()` from `metric-chart.tsx`, so ECharts is
 * never part of the initial route bundle. Named imports let the bundler keep
 * only the bar/line chart pieces actually used instead of the whole charts and
 * components barrels.
 */

import { BarChart, LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";

import type { ECharts, EChartsCoreOption } from "echarts/core";

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

export type { ECharts, EChartsCoreOption };

export function initECharts(container: HTMLElement): ECharts {
  return echarts.init(container);
}
