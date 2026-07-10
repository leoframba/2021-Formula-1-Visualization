/**
 * Parameterized race-trace chart for a single Grand Prix.
 * Delta time is measured against a median "ghost car" pace.
 */
function createRaceTrace(config) {
  const {
    containerId,
    title,
    lapCsv,
    resultsCsv,
    safetyCars = [],
    redFlags = [],
  } = config;

  const root = d3.select(`#${containerId}`);
  if (root.empty()) {
    console.warn(`RaceTrace: container #${containerId} not found`);
    return Promise.resolve();
  }

  return Promise.all([
    d3.csv(lapCsv),
    d3.csv("data/drivers.csv"),
    d3.csv("data/status.csv"),
    d3.csv(resultsCsv),
  ]).then(([gpData, driverData, statusData, resultsData]) => {
    const width = 1200;
    const height = 800;
    const margin = { t: 100, b: 100, l: 50, r: 20 };
    const clipId = `clip-${containerId}`;

    const svg = root
      .append("svg")
      .attr("class", "race-chart")
      .attr("height", height)
      .attr("width", width)
      .attr("viewBox", [0, 0, width, height])
      .attr("role", "img")
      .attr("aria-label", title);

    svg
      .append("text")
      .attr("x", margin.l)
      .attr("y", margin.t - 40)
      .attr("fill", "currentColor")
      .attr("text-anchor", "start")
      .attr("font-size", "32px")
      .attr("font-weight", "600")
      .text(title);

    const lineData = [];
    const lapAvg = [];

    driverData.forEach((d) => {
      d.DriverID = +d.DriverID;
      d.order = +d.order;
    });

    gpData.forEach((d) => {
      d.milliseconds = +d.milliseconds;
      d.driverId = +d.driverId;
      d.lap = +d.lap;

      const dIndex = lineData.findIndex((item) => item.id === d.driverId);
      if (dIndex === -1) {
        lineData.push({
          id: d.driverId,
          lapData: [{ lap: 1, mSec: d.milliseconds }],
        });
      } else {
        const prev =
          lineData[dIndex].lapData[lineData[dIndex].lapData.length - 1].mSec;
        lineData[dIndex].lapData.push({
          lap: d.lap,
          mSec: prev + d.milliseconds,
        });
      }

      const lIndex = lapAvg.findIndex((item) => item.lap === d.lap);
      if (lIndex === -1) {
        lapAvg.push({ lap: d.lap, avg: 0, times: [d.milliseconds] });
      } else {
        lapAvg[lIndex].times.push(d.milliseconds);
      }
    });

    lapAvg.forEach((d) => {
      if (d.lap === 1) {
        d.avg = d3.mean(d.times);
      } else {
        d.avg = lapAvg[d.lap - 2].avg + d3.median(d.times);
      }
    });

    const yExtentArr = [];
    lineData.forEach((driver) => {
      driver.lapData.forEach((lap) => {
        lap.mSec = (lapAvg[lap.lap - 1].avg - lap.mSec) / 1000;
        yExtentArr.push(lap.mSec);
      });
    });

    const xScale = d3
      .scaleLinear()
      .domain([1, lapAvg.length + 0.5])
      .range([margin.l, width - margin.r]);

    // Robust y-domain: Tukey fences so extreme outliers (e.g. Mazepin in
    // Azerbaijan) don't collapse the rest of the field into a flat line.
    // Paths are already clipped to the plot area.
    const sortedDeltas = yExtentArr.slice().sort(d3.ascending);
    const [rawMin, rawMax] = d3.extent(sortedDeltas);
    const q1 = d3.quantileSorted(sortedDeltas, 0.25);
    const q3 = d3.quantileSorted(sortedDeltas, 0.75);
    const iqr = q3 - q1 || 1;
    const yMin = Math.max(rawMin, q1 - 3 * iqr);
    const yMax = Math.min(rawMax, q3 + 3 * iqr);
    const yScale = d3
      .scaleLinear()
      .domain([yMin, yMax + 5])
      .range([height - margin.b, margin.t]);

    const xAxis = d3
      .axisBottom(xScale)
      .ticks(Math.min(25, lapAvg.length))
      .tickSize(-height + margin.t + margin.b);

    svg
      .append("g")
      .attr("class", "axis")
      .attr("id", "x_axis")
      .attr("transform", `translate(0, ${height - margin.b})`)
      .style("font-size", "15px")
      .call(xAxis);

    svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height - 50)
      .attr("text-anchor", "middle")
      .attr("font-size", "18px")
      .text("Lap Number");

    const yAxis = d3.axisLeft(yScale).tickSize(-width + margin.r + margin.l);

    svg
      .append("g")
      .attr("class", "axis")
      .attr("id", "y_axis")
      .attr("transform", `translate(${margin.l}, 0)`)
      .style("font-size", "15px")
      .call(yAxis);

    svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2.5)
      .attr("y", margin.l - 35)
      .attr("text-anchor", "middle")
      .attr("font-size", "18px")
      .text("Delta Time (s)");

    const makeLine = d3
      .line()
      .curve(d3.curveLinear)
      .x((d) => xScale(d.lap))
      .y((d) => yScale(d.mSec));

    const legendBtnW = xScale(10) - xScale(4);
    let legendX = xScale(4);

    function highlightPaths(opacity) {
      root.selectAll(".driverPath").attr("opacity", opacity);
    }

    safetyCars.forEach((period, index) => {
      const [start, end] = period;
      const scId = `sc-${containerId}-${index}`;

      svg
        .append("rect")
        .attr("x", xScale(start))
        .attr("y", margin.t)
        .attr("height", height - margin.t - margin.b)
        .attr("width", xScale(end) - xScale(start))
        .attr("fill", "yellow")
        .attr("id", scId)
        .attr("class", "sc-band")
        .attr("fill-opacity", 0.2)
        .attr("stroke", "none");

      svg
        .append("rect")
        .attr("x", legendX)
        .attr("y", height - 65)
        .attr("height", 30)
        .attr("width", legendBtnW)
        .attr("fill", "yellow")
        .attr("fill-opacity", 0.2)
        .attr("stroke", "black")
        .attr("cursor", "pointer")
        .on("mouseover", () => {
          root.select(`#${scId}`).attr("stroke", "black").attr("stroke-width", "2px");
          highlightPaths(0.2);
        })
        .on("mouseout", () => {
          root.select(`#${scId}`).attr("stroke", "none");
          highlightPaths(1);
        });

      svg
        .append("text")
        .attr("x", legendX + legendBtnW / 2)
        .attr("y", height - 45)
        .attr("text-anchor", "middle")
        .attr("font-size", "16px")
        .attr("pointer-events", "none")
        .text(safetyCars.length > 1 ? `Safety Car ${index + 1}` : "Safety Car");

      legendX += legendBtnW + 16;
    });

    redFlags.forEach((lap, index) => {
      const rfId = `rf-${containerId}-${index}`;

      svg
        .append("line")
        .attr("x1", xScale(lap))
        .attr("y1", margin.t)
        .attr("x2", xScale(lap))
        .attr("y2", height - margin.b)
        .attr("id", rfId)
        .attr("class", "rf-line")
        .attr("opacity", 1)
        .attr("stroke", "red")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "3");

      svg
        .append("rect")
        .attr("x", legendX)
        .attr("y", height - 65)
        .attr("height", 30)
        .attr("width", legendBtnW)
        .attr("fill", "red")
        .attr("fill-opacity", 0.2)
        .attr("stroke", "red")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "3")
        .attr("cursor", "pointer")
        .on("mouseover", () => {
          root
            .select(`#${rfId}`)
            .attr("stroke-width", "4px")
            .attr("stroke-dasharray", "0");
          highlightPaths(0.2);
        })
        .on("mouseout", () => {
          root
            .select(`#${rfId}`)
            .attr("stroke-width", "2px")
            .attr("stroke-dasharray", "3");
          highlightPaths(1);
        });

      svg
        .append("text")
        .attr("x", legendX + legendBtnW / 2)
        .attr("y", height - 45)
        .attr("text-anchor", "middle")
        .attr("font-size", "16px")
        .attr("pointer-events", "none")
        .text(redFlags.length > 1 ? `Red Flag ${index + 1}` : "Red Flag");

      legendX += legendBtnW + 16;
    });

    const lastLap = lapAvg.length + 0.3;
    const flagX = xScale(lastLap);
    const flagWidth = 14;
    const flagTop = margin.t;
    const flagHeight = height - margin.t - margin.b;
    const checkSize = 7;
    const patternId = `chequer-${containerId}`;

    const defs = svg.append("defs");
    const chequer = defs
      .append("pattern")
      .attr("id", patternId)
      .attr("width", checkSize * 2)
      .attr("height", checkSize * 2)
      .attr("patternUnits", "userSpaceOnUse");

    chequer
      .append("rect")
      .attr("width", checkSize * 2)
      .attr("height", checkSize * 2)
      .attr("fill", "#fff");
    chequer
      .append("rect")
      .attr("width", checkSize)
      .attr("height", checkSize)
      .attr("fill", "#111");
    chequer
      .append("rect")
      .attr("x", checkSize)
      .attr("y", checkSize)
      .attr("width", checkSize)
      .attr("height", checkSize)
      .attr("fill", "#111");

    // Clip driver paths so they stop at the finish gate
    defs
      .append("clipPath")
      .attr("id", clipId)
      .append("rect")
      .attr("x", margin.l)
      .attr("y", margin.t)
      .attr("width", Math.max(0, flagX - margin.l))
      .attr("height", height - margin.t - margin.b);

    svg
      .append("line")
      .attr("x1", margin.l)
      .attr("y1", yScale(0))
      .attr("x2", flagX)
      .attr("y2", yScale(0))
      .attr("stroke-width", 2)
      .attr("opacity", 0.5)
      .attr("stroke", "black")
      .attr("stroke-dasharray", "20");

    lineData.forEach((driverLine) => {
      const di = driverData.findIndex((item) => item.DriverID === driverLine.id);
      if (di < 0) return;

      svg
        .append("path")
        .attr("fill", "none")
        .attr("stroke-width", 2)
        .attr("class", "driverPath")
        .attr("id", `P${driverLine.id}`)
        .attr("visibility", "visible")
        .attr("clip-path", `url(#${clipId})`)
        .attr("stroke-dasharray", driverData[di].Check === "TRUE" ? "0" : "10")
        .attr("stroke", driverData[di].Color)
        .attr("d", makeLine(driverLine.lapData));
    });

    // Checkered finish flag drawn above the paths
    svg
      .append("rect")
      .attr("x", flagX - 3)
      .attr("y", flagTop)
      .attr("width", 3)
      .attr("height", flagHeight)
      .attr("fill", "#111")
      .attr("opacity", 0.15)
      .attr("pointer-events", "none");

    svg
      .append("rect")
      .attr("class", "finish-flag")
      .attr("x", flagX)
      .attr("y", flagTop)
      .attr("width", flagWidth)
      .attr("height", flagHeight)
      .attr("fill", `url(#${patternId})`)
      .attr("stroke", "#111")
      .attr("stroke-width", 1)
      .attr("pointer-events", "none");

    svg
      .append("text")
      .attr("x", flagX + flagWidth / 2)
      .attr("y", flagTop - 12)
      .attr("text-anchor", "middle")
      .attr("font-size", "11px")
      .attr("font-weight", "700")
      .attr("letter-spacing", "0.06em")
      .attr("fill", "#111")
      .attr("pointer-events", "none")
      .text("FINISH");

    const results = [];
    resultsData.forEach((d) => {
      d.driverId = +d.driverId;
      if (results.findIndex((item) => item.id === d.driverId) >= 0) return;

      const dI = driverData.findIndex((item) => item.DriverID === d.driverId);
      const sI = statusData.findIndex((item) => item.statusId === d.statusId);
      if (dI < 0 || sI < 0) return;

      results.push({
        id: d.driverId,
        name: driverData[dI].Name,
        team: driverData[dI].Team,
        laps: d.laps,
        grid: d.grid,
        pos: d.position,
        status: statusData[sI].status,
        color: driverData[dI].Color,
        check: driverData[dI].Check,
        order: driverData[dI].order,
      });
    });

    const legs = [...results].sort((a, b) => d3.ascending(a.order, b.order));

    const legendSet = {
      h: 150,
      w: width - margin.l - margin.r,
    };
    const legend = root
      .append("svg")
      .attr("class", "race-legend")
      .attr("height", legendSet.h)
      .attr("width", legendSet.w)
      .attr("viewBox", [0, 0, legendSet.w, legendSet.h]);

    function setDriverVisible(driverId, visible) {
      const path = root.select(`#P${driverId}`);
      const legendCell = root.select(`#L${driverId}`);
      const tableCell = root.select(`#T${driverId}`);

      path.attr("visibility", visible ? "visible" : "hidden");
      [legendCell, tableCell].forEach((cell) => {
        cell
          .attr("fill", visible ? "none" : "red")
          .attr("fill-opacity", visible ? "1" : ".3")
          .attr("toggle", visible ? "on" : "off");
      });
    }

    function highlightDriver(driverId, on) {
      const path = root.select(`#P${driverId}`);
      const legendCell = root.select(`#L${driverId}`);
      const tableCell = root.select(`#T${driverId}`);

      if (on) {
        root.selectAll(".driverPath").attr("opacity", 0.2);
        path.attr("opacity", 1).attr("stroke-width", 6);
        legendCell.attr("fill", "#fee8c8").attr("stroke-width", 3);
        tableCell.attr("fill", "#fee8c8").attr("stroke-width", 3);
      } else {
        root.selectAll(".driverPath").attr("opacity", 1).attr("stroke-width", 2);
        if (legendCell.attr("toggle") === "on") {
          legendCell.attr("fill", "none").attr("stroke-width", 0);
        }
        if (tableCell.attr("toggle") === "on") {
          tableCell.attr("fill", "none").attr("stroke-width", 0);
        }
      }
    }

    function buildLegend(columns, rows, x, y, w, h) {
      const rectH = h / rows;
      const rectW = w / columns;
      let idx = 0;

      for (let i = 0; i < columns; i++) {
        const rectX = x + i * rectW;
        for (let k = 0; k < rows; k++) {
          if (idx >= legs.length) return;
          const entry = legs[idx];
          const rectY = y + k * rectH;
          const hasLaps = +entry.laps > 0;

          legend
            .append("rect")
            .attr("x", rectX)
            .attr("y", rectY)
            .attr("width", rectW)
            .attr("height", rectH)
            .attr("fill", hasLaps ? "none" : "red")
            .attr("fill-opacity", hasLaps ? "1" : ".3")
            .attr("toggle", "on")
            .attr("driverId", entry.id)
            .attr("id", `L${entry.id}`)
            .attr("stroke", "black")
            .attr("stroke-width", hasLaps ? 0 : 3)
            .attr("cursor", hasLaps ? "pointer" : "default")
            .attr("pointer-events", hasLaps ? "all" : "none")
            .on("click", function () {
              const cell = d3.select(this);
              const visible = cell.attr("toggle") === "on";
              setDriverVisible(cell.attr("driverId"), !visible);
            })
            .on("mouseover", function () {
              const cell = d3.select(this);
              if (cell.attr("toggle") === "on") {
                highlightDriver(cell.attr("driverId"), true);
              }
            })
            .on("mouseout", function () {
              highlightDriver(d3.select(this).attr("driverId"), false);
            });

          legend
            .append("text")
            .attr("x", rectX + rectW / 2)
            .attr("y", rectY + rectH / 2 - 5)
            .attr("text-anchor", "middle")
            .attr("font-size", "18px")
            .attr("pointer-events", "none")
            .text(entry.name);

          legend
            .append("line")
            .attr("x1", rectX + 10)
            .attr("y1", rectY + rectH / 2 + 5)
            .attr("x2", rectX + rectW - 10)
            .attr("y2", rectY + rectH / 2 + 5)
            .attr("stroke", entry.color)
            .attr("stroke-width", 6)
            .attr("stroke-dasharray", entry.check === "TRUE" ? 0 : 10)
            .style("pointer-events", "none");

          idx += 1;
        }
      }
    }

    buildLegend(10, 2, 1, 1, legendSet.w - 1, legendSet.h - 2);

    const rtSet = {
      h: height + legendSet.h - margin.t - 20,
      w: 500,
    };
    const raceTable = root
      .append("svg")
      .attr("class", "race-results")
      .attr("height", rtSet.h)
      .attr("width", rtSet.w)
      .attr("viewBox", [0, 0, rtSet.w, rtSet.h]);

    const resultCol = ["Pos.", "Driver", "Team", "Grid", "Laps", "Status"];

    function buildTable(columns, rows, x, y, w, h) {
      const rectH = h / (rows + 1);
      const rectW = [0.1, 0.2, 0.22, 0.12, 0.12, 0.24].map((d) => d * w);
      let rectX = x;
      let prevX = 0;

      for (let i = 0; i < columns; i++) {
        rectX += prevX;
        prevX = rectW[i];
        raceTable
          .append("rect")
          .attr("x", rectX)
          .attr("y", y)
          .attr("width", rectW[i])
          .attr("height", rectH)
          .attr("fill", "white")
          .attr("stroke", "black")
          .attr("stroke-width", 0);

        raceTable
          .append("text")
          .attr("x", i === 1 || i === 2 ? rectX + 10 : rectW[i] / 2 + rectX + 5)
          .attr("y", rectH / 2 + y + 5)
          .attr("text-anchor", i === 0 || i === 3 || i === 4 ? "middle" : "start")
          .attr("font-size", "16px")
          .attr("pointer-events", "none")
          .style("font-weight", "bold")
          .text(resultCol[i]);
      }

      raceTable
        .append("line")
        .attr("x1", 0)
        .attr("y1", rectH)
        .attr("x2", rtSet.w)
        .attr("y2", rectH)
        .attr("stroke", "black")
        .attr("stroke-width", 1);

      y += rectH;

      for (let i = 0; i < rows; i++) {
        const hasLaps = +results[i].laps > 0;
        raceTable
          .append("rect")
          .attr("x", x)
          .attr("y", i * rectH + y)
          .attr("width", w)
          .attr("height", rectH)
          .attr("fill", hasLaps ? "none" : "red")
          .attr("fill-opacity", hasLaps ? "1" : ".3")
          .attr("toggle", "on")
          .attr("driverId", results[i].id)
          .attr("id", `T${results[i].id}`)
          .attr("stroke", "black")
          .attr("stroke-width", hasLaps ? 0 : 3)
          .attr("cursor", hasLaps ? "pointer" : "default")
          .attr("pointer-events", hasLaps ? "all" : "none")
          .on("click", function () {
            const cell = d3.select(this);
            const visible = cell.attr("toggle") === "on";
            setDriverVisible(cell.attr("driverId"), !visible);
          })
          .on("mouseover", function () {
            const cell = d3.select(this);
            if (cell.attr("toggle") === "on") {
              highlightDriver(cell.attr("driverId"), true);
            }
          })
          .on("mouseout", function () {
            highlightDriver(d3.select(this).attr("driverId"), false);
          });
      }

      rectX = x;
      prevX = 0;
      for (let i = 0; i < columns; i++) {
        rectX += prevX;
        prevX = rectW[i];
        for (let k = 0; k < rows; k++) {
          const rectY = y + k * rectH;
          raceTable
            .append("text")
            .attr(
              "x",
              i === 1 || i === 2 ? rectX + 10 : rectW[i] / 2 + rectX + 5
            )
            .attr("y", rectH / 2 + rectY + 5)
            .attr(
              "text-anchor",
              i === 0 || i === 3 || i === 4 ? "middle" : "start"
            )
            .attr("font-size", "16px")
            .attr("pointer-events", "none")
            .text(() => {
              switch (i) {
                case 0:
                  return results[k].pos === "\\N" ? "--" : String(results[k].pos);
                case 1:
                  return results[k].name;
                case 2:
                  return results[k].team;
                case 3:
                  return results[k].grid;
                case 4:
                  return results[k].laps;
                case 5:
                  return results[k].status;
                default:
                  return "";
              }
            });
        }
      }
    }

    buildTable(resultCol.length, results.length, 2, 2, rtSet.w - 3, rtSet.h - 3);
  });
}
