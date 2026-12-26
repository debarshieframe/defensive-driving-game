# Storyboard coverage

How each part of the storyboard appears in the game, and what still needs a decision.

## Levels

| Level | Scenes in the game |
|---|---|
| 1. City Traffic | Starting the journey, entering traffic, bumper-to-bumper traffic, sudden braking, pedestrian crossing, lane discipline, traffic signal |
| 2. Intersections | Approaching a junction, U-turn, right turn with oncoming traffic, uncontrolled intersection, roundabout, lane change |
| 3. Hazard Recognition | Parked vehicle door, child near the school, truck blind spot, sudden obstacle, emergency vehicle, aggressive driver, animal crossing |
| 4. Highway Driving | Highway entry, maintaining speed, following distance, overtaking a truck, dipper and headlights, lane discipline, exit ramp |
| 5. Adverse Conditions | Heavy rainfall, potholes and waterlogging, foggy stretch, night driving, sudden braking on a wet road, vehicle breakdown, final challenge |

## Features

| Storyboard item | In the game |
|---|---|
| Two vehicles, first and third person | Yes. Handling, gear, tips and some checks differ by vehicle |
| Indicators, mirrors, blind spots, horn, headlights, wipers | Yes. Mirrors show the real view behind |
| Driving instructor | On-screen text; spoken instructions can be turned on from the pause menu |
| Near-miss detection | Yes |
| Replay | Plays automatically after a critical violation, followed by the safer choice |
| Scoring 40/25/20/15, penalties, critical failures | Yes, in `config/scoring.json` |
| Quizzes | 28 questions in total; each quiz picks 3 at random |
| Randomised events | Brake, door, bus and hazard timings vary; quiz questions and answers are shuffled |
| Employee report | Overall and level scores, critical violations, improvement areas, recommended action, CSV and print |
| Free practice | Added: a separate town with no scoring |

## Differences from the storyboard

1. **Level 2, scene 3 is a right turn.** The storyboard says left turn, but India drives on the left, so the turn that crosses oncoming traffic is the right turn.
2. **Web technology instead of Unity,** chosen on 24 December 2026. It still builds a Windows .exe.
3. **Demisters are not included.** Wipers and lights are.
4. **Signs are simplified drawings,** not official artwork.

## Needs a decision or a review

- Road-safety expert review of rules, signs, quiz wording, penalties and time gaps
- Pass mark (now 70, with no critical violation) and whether retries should be limited (now unlimited; the latest attempt counts)
- Whether results must be stored centrally. They are now saved only on the computer used, and anyone using that computer can open them
- Playtesting with real trainees in both vehicles, on the target office laptops
