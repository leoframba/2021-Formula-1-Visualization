/**
 * Zoomable world map of 2021 F1 circuits with schedule table.
 */
(function initCircuitMap() {
  const width = 1100;
  const height = 600;
  let centered = null;
  let zoomed = false;

  const svg = d3
    .select("#d3-container-CircuitMap")
    .append("svg")
    .attr("class", "circuit-map")
    .attr("height", height)
    .attr("width", width)
    .attr("viewBox", [0, 0, width, height])
    .attr("role", "img")
    .attr("aria-label", "World map of 2021 Formula 1 circuits");

  const toolD = { h: 50, w: width };
  const tool = d3
    .select("#d3-container-CircuitMap")
    .append("svg")
    .attr("class", "circuit-toolbar")
    .attr("height", toolD.h)
    .attr("width", toolD.w)
    .attr("viewBox", [0, 0, toolD.w, toolD.h]);

  tool
    .append("rect")
    .attr("class", "background")
    .attr("height", toolD.h)
    .attr("width", toolD.w);

  tool
    .append("text")
    .attr("class", "countryLabel")
    .attr("x", 10)
    .attr("y", toolD.h / 1.5)
    .attr("text-anchor", "start")
    .attr("font-size", "18px")
    .text("Country: None Selected");

  tool
    .append("text")
    .attr("class", "circCount")
    .attr("x", toolD.w - 220)
    .attr("y", toolD.h / 1.5)
    .attr("text-anchor", "start")
    .attr("font-size", "18px")
    .text("");

  const rtSet = { h: height + toolD.h, w: 500 };
  const raceTable = d3
    .select("#d3-container-CircuitMap")
    .append("svg")
    .attr("class", "circuit-table")
    .attr("height", rtSet.h)
    .attr("width", rtSet.w)
    .attr("viewBox", [0, 0, rtSet.w, rtSet.h]);

  const projection = d3
    .geoEqualEarth()
    .scale(250)
    .center([15, 10])
    .translate([width / 2, height / 2]);

  const path = d3.geoPath().projection(projection);
  const g = svg.append("g");
  const circCount = [];

  g.append("rect")
    .attr("class", "background")
    .attr("width", width)
    .attr("height", height)
    .on("dblclick", reset);

  Promise.all([d3.json("data/world-map.json"), d3.csv("data/circuits.csv")]).then(
    ([countData, circData]) => {
      circData.forEach((d) => {
        d.lat = +d.lat;
        d.lng = +d.lng;
        d.round = +d.round;

        const i = circCount.findIndex((item) => item.id === d.country);
        if (i < 0) {
          circCount.push({ id: d.country, count: 1 });
        } else {
          circCount[i].count += 1;
        }
      });

      const circCols = ["Race #", "Circuit", "Country"];
      const circTable = circData
        .filter((d) => d.round >= 0)
        .map((d) => ({
          round: d.round,
          name: d.name,
          country: d.country,
          id: d.circuitId,
          link: d.link,
          cancel: d.covid,
        }));
      circTable.sort((a, b) => d3.ascending(a.round, b.round));

      function buildTable(columns, rows, x, y, w, h) {
        const rectH = h / (rows + 1);
        const rectW = [0.15, 0.6, 0.25].map((d) => d * w);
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
            .attr("x", i === 1 || i === 2 ? rectX + 15 : rectW[i] / 2 + rectX + 5)
            .attr("y", rectH / 2 + y + 5)
            .attr("text-anchor", i === 1 || i === 2 ? "start" : "middle")
            .attr("font-size", "15px")
            .attr("pointer-events", "none")
            .style("font-weight", "bold")
            .text(circCols[i]);
        }

        raceTable
          .append("line")
          .attr("x1", 0)
          .attr("y1", rectH)
          .attr("x2", w)
          .attr("y2", rectH)
          .attr("stroke", "black")
          .attr("stroke-width", 1);

        y += rectH;

        for (let i = 0; i < rows; i++) {
          raceTable
            .append("rect")
            .attr("x", x)
            .attr("y", i * rectH + y)
            .attr("width", w)
            .attr("height", rectH)
            .attr("fill", "none")
            .attr("stroke", "black")
            .attr("stroke-width", 0)
            .attr("link", circTable[i].link)
            .attr("cursor", "pointer")
            .attr("pointer-events", "all")
            .attr("cancel", circTable[i].cancel)
            .attr("circId", circTable[i].id)
            .on("mouseover", function () {
              const d = d3.select(this);
              d.attr("fill", "#fee8c8").attr("stroke-width", 3);
              d3.select(`#f${d.attr("circId")}`)
                .transition()
                .duration(200)
                .attr("r", zoomed ? 3 : 15)
                .attr("fill", "#fee8c8")
                .attr("stroke-width", zoomed ? 0.5 : 2)
                .attr("stroke", "black");
            })
            .on("mouseleave", function () {
              const d = d3.select(this);
              d.attr("fill", "none").attr("stroke-width", 0);
              d3.select(`#f${d.attr("circId")}`)
                .transition()
                .duration(200)
                .attr("r", zoomed ? 1 : 3)
                .attr("fill", d.attr("cancel") === "TRUE" ? "green" : "red")
                .attr("stroke-width", 0);
            })
            .on("click", function () {
              const target = document.getElementById(d3.select(this).attr("link"));
              if (target) target.scrollIntoView({ behavior: "smooth" });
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
                i === 1 || i === 2 ? rectX + 15 : rectW[i] / 2 + rectX + 5
              )
              .attr("y", rectH / 2 + rectY + 5)
              .attr("text-anchor", i === 1 || i === 2 ? "start" : "middle")
              .attr("font-size", "15px")
              .attr("pointer-events", "none")
              .text(() => {
                if (i === 0) return String(circTable[k].round);
                if (i === 1) return circTable[k].name;
                return circTable[k].country;
              });
          }
        }
      }

      buildTable(circCols.length, circTable.length, 2, 2, rtSet.w - 3, rtSet.h - 3);

      g.selectAll("path")
        .data(countData.features)
        .enter()
        .append("path")
        .attr("class", "countries")
        .attr("d", path)
        .attr("fill", "ghostwhite")
        .attr("cursor", "pointer")
        .attr("id", (d) => d.properties.sovereignt)
        .attr("stroke-width", "0.2px")
        .attr("stroke", "black")
        .attr("centX", (d) => path.centroid(d)[0])
        .attr("centY", (d) => path.centroid(d)[1])
        .on("click", clicked);

      const tooltip = d3
        .select("body")
        .append("div")
        .style("opacity", 0)
        .attr("class", "tooltip")
        .style("pointer-events", "none")
        .style("background-color", "white")
        .style("border", "solid")
        .style("border-width", "2px")
        .style("border-radius", "5px")
        .style("padding", "5px")
        .style("font-size", "15px");

      const circFlags = g
        .selectAll(".flag")
        .data(circData)
        .enter()
        .append("circle")
        .attr("class", "flag")
        .attr("r", 4)
        .attr("id", (d) => `f${d.circuitId}`)
        .attr("name", (d) => d.name)
        .attr("link", (d) => d.link)
        .attr("covid", (d) => d.covid)
        .attr("country", (d) => d.country)
        .attr("url", (d) => d.link)
        .attr("fill", (d) => (d.covid === "FALSE" ? "red" : "green"))
        .attr("transform", (d) => `translate(${projection([d.lng, d.lat])})`);

      circFlags
        .on("mouseover", function () {
          tooltip.style("opacity", 1);
          d3.selectAll(".flag").attr("opacity", 0.5);
          d3.select(this)
            .attr("opacity", 1)
            .transition()
            .duration(200)
            .attr("r", zoomed ? 3 : 10)
            .attr("cursor", "pointer");
        })
        .on("mousemove", function (event) {
          const el = d3.select(this);
          const name = el.attr("name");
          const country = el.attr("country");

          if (el.attr("covid") === "TRUE") {
            tooltip.html(`Country: ${country}<br>Circuit: ${name}`);
          } else {
            let status = el.attr("url");
            status = status === "belg" ? "Rain" : status;
            tooltip.html(
              `Country: ${country}<br>Circuit: ${name}<br>Cancelled: ${status}`
            );
          }

          tooltip
            .style("left", `${event.pageX + 9}px`)
            .style("top", `${event.pageY - 43}px`);
        })
        .on("mouseout", function () {
          tooltip.style("opacity", 0);
          d3.select(this)
            .transition()
            .duration(200)
            .attr("r", zoomed ? 1 : 4);
          d3.selectAll(".flag").attr("opacity", 1);
        })
        .on("click", function () {
          const target = document.getElementById(d3.select(this).attr("link"));
          if (target) target.scrollIntoView({ behavior: "smooth" });
        });
    }
  );

  function clicked(event) {
    const d = d3.select(this);
    let x;
    let y;
    let zoomLevel;

    if (event && centered !== d.attr("centX")) {
      x = parseFloat(d.attr("centX"));
      y = parseFloat(d.attr("centY"));

      if (d.attr("id") === "Russia") {
        x -= 100;
        y += 20;
      } else if (d.attr("id") === "Brazil") {
        y += 20;
      }

      zoomLevel = 4.5;
      centered = d.attr("centX");

      g.selectAll(".countries")
        .attr("fill", "ghostwhite")
        .attr("stroke-width", "0.1px");
      g.selectAll(".flag").transition().duration(1000).attr("r", 1);

      d.attr("fill", "#fee8c8").attr("stroke-width", "0.2px");

      const country = d.attr("id");
      const i = circCount.findIndex((item) => item.id === country);
      const count = i >= 0 ? circCount[i].count : 0;

      tool.select(".countryLabel").text(`Country: ${country}`);
      tool.select(".circCount").text(`Number of Circuits: ${count}`);

      g.transition()
        .duration(1000)
        .attr(
          "transform",
          `translate(${width / 2},${height / 2})scale(${zoomLevel})translate(${-x},${-y})`
        );
      zoomed = true;
    } else {
      reset();
    }
  }

  function reset() {
    centered = null;
    g.transition().duration(1000).attr("transform", "scale(1)");
    g.selectAll(".countries")
      .transition()
      .duration(1000)
      .attr("fill", "ghostwhite")
      .attr("stroke-width", "0.2px");
    g.selectAll(".flag").transition().duration(1000).attr("r", 4);
    tool.select(".countryLabel").text("Country: None Selected");
    tool.select(".circCount").text("");
    zoomed = false;
  }
})();
