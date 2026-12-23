# Portfolio
A portfolio website for Parth: a 3D racing garage where the parts of the car open the projects.

Live at https://boroleparth.github.io/Portfolio/

Plain HTML and JavaScript modules, with no build step. Three.js 0.187.0 and three-mesh-bvh 0.9.18 are copied into `vendor/`. To run it locally, serve this folder, for example with `python3 -m http.server`, and open the address it prints. What each part opens is the `SECTIONS` list at the top of `main.js`.

"Memory lane" is a drone lap of Spa with seven boards. Their words and pictures live in `memories.js`; nothing else needs editing to fill them.

## Data
- Circuit outline: Tomislav Bacinger's f1-circuits (MIT; notice in `spa-line.js`).
- Racing line, speeds and heights: adapted from [TracingInsights-Archive/2025](https://github.com/TracingInsights-Archive/2025) ([Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)), smoothed and fitted to this smaller track.
- Road edges, used to measure that line: [TUMFTM/racetrack-database](https://github.com/TUMFTM/racetrack-database) (LGPL 3.0). None of its files are included here.
