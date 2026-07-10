/**
 * Season heatmap: laps spent in each finishing position per driver.
 */
(function initHeatmap() {
  Promise.all([
    d3.csv("data/lap-times.csv"),
    d3.csv("data/drivers.csv"),
  ]).then(([lapData, driverData]) => {
    const width = 1200;
    const height = 900;
    const margin = { t: 125, b: 150, l: 150, r: 100 };

    const svg = d3
      .select("#d3-container-Heatmap")
      .append("svg")
      .attr("class", "heatmap-chart")
      .attr("height", height)
      .attr("width", width)
      .attr("viewBox", [0, 0, width, height])
      .attr("role", "img")
      .attr("aria-label", "Number of laps per position heatmap")
      .append("g");

    svg
      .append("text")
      .attr("x", 100)
      .attr("y", 60)
      .attr("text-anchor", "start")
      .style("font-size", "36px")
      .style("font-weight", "600")
      .text("Number of Laps Per Position");

    let graphData = driverData.map((d) => {
      const driver = {
        id: d.DriverID,
        name: d.Name,
        team: d.Team,
        lapData: [],
        laps: [],
        avgPos: 0,
      };
      for (let i = 0; i < 20; i++) {
        driver.lapData.push(0);
      }
      return driver;
    });

    lapData.forEach((d) => {
      d.position = +d.position;
      const i = graphData.findIndex((item) => item.id === d.driverId);
      if (i >= 0) {
        graphData[i].lapData[d.position - 1] += 1;
        graphData[i].laps.push(d.position);
      }
    });

    graphData.forEach((d) => {
      d.avgPos = d3.mean(d.laps);
    });

    graphData = graphData
      .slice()
      .sort((a, b) => d3.ascending(a.avgPos, b.avgPos));

    const yScale = d3
      .scaleBand()
      .domain(graphData.map((d) => d.name))
      .range([margin.t, height - margin.b])
      .padding(0.02);

    const avgScale = d3
      .scaleBand()
      .domain(graphData.map((d) => d3.mean(d.laps)))
      .range([margin.t, height - margin.b]);

    svg
      .append("g")
      .attr("class", "yAxis")
      .style("font-size", "22px")
      .attr("transform", `translate(${margin.l}, 0)`)
      .call(d3.axisLeft(yScale).tickSize(0));

    svg
      .append("g")
      .attr("class", "yAxis")
      .style("font-size", "22px")
      .attr("transform", `translate(${width - margin.r}, 0)`)
      .call(d3.axisRight(avgScale).tickSize(0).tickFormat(d3.format(".2f")));

    svg
      .append("text")
      .attr("transform", "rotate(90)")
      .attr("x", height / 2 - 20)
      .attr("y", -width + 30)
      .attr("text-anchor", "middle")
      .attr("font-size", "22px")
      .text("Average Lap Position");

    const xScale = d3
      .scaleBand()
      .domain(d3.range(1, 21))
      .range([margin.l, width - margin.r])
      .padding(0.02);

    svg
      .append("g")
      .attr("class", "xAxis")
      .style("font-size", "22px")
      .attr("transform", `translate(0, ${margin.t})`)
      .call(d3.axisTop(xScale).tickSize(0));

    const colorMax = d3.max(graphData.map((d) => d3.max(d.lapData)));
    const logScale = d3.scaleLog().domain([1, colorMax]);
    const colorScale = d3.scaleSequential((d) =>
      d3.interpolateMagma(logScale(d))
    );

    const legendX = 100;
    const legendY = height - 70;

    svg
      .append("text")
      .attr("x", 310)
      .attr("y", legendY - 10)
      .attr("text-anchor", "start")
      .style("font-size", "22px")
      .text("Number of Laps");

    for (let i = 0; i < 10; i++) {
      svg
        .append("rect")
        .attr("x", legendX + 45 + i * 50)
        .attr("y", legendY)
        .attr("rx", 2)
        .attr("ry", 2)
        .attr("width", xScale.bandwidth())
        .attr("height", yScale.bandwidth())
        .style("fill", colorScale(Math.pow(2, i)))
        .style("opacity", 0.8);

      const label = Math.pow(2, i).toString();
      svg
        .append("text")
        .attr("x", legendX + 63 + i * 50 - i * 1.3)
        .attr("y", legendY + 50)
        .attr("text-anchor", "middle")
        .style("font-size", "18px")
        .text(() => {
          if (i === 0) return "0";
          if (i === 9) return `${label}+`;
          return label;
        });
    }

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
      .style("padding", "5px");

    graphData.forEach((driver) => {
      driver.lapData.forEach((count, p) => {
        svg
          .append("rect")
          .attr("x", xScale(p + 1))
          .attr("y", yScale(driver.name))
          .attr("rx", 2)
          .attr("ry", 2)
          .attr("value", count)
          .attr("width", xScale.bandwidth())
          .attr("height", yScale.bandwidth())
          .style("fill", colorScale(count))
          .style("opacity", 0.8)
          .on("mouseover", function () {
            tooltip.style("opacity", 1);
            d3.select(this).style("stroke", "black").style("opacity", 1);
          })
          .on("mousemove", function (event) {
            const lapCount = d3.select(this).attr("value");
            tooltip
              .html(`Laps: ${lapCount}`)
              .style("left", `${event.pageX + 9}px`)
              .style("top", `${event.pageY - 43}px`);
          })
          .on("mouseleave", function () {
            tooltip.style("opacity", 0);
            d3.select(this).style("stroke", "none").style("opacity", 0.8);
          });
      });
    });
  });
})();
