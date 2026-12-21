# Animals on the verges

## What the references establish

| Area | Evidence | How it affects the model |
| --- | --- | --- |
| Student parking, west of Main Gate | In local drone flight **0001 at 02:08–02:30**, two dark, short-haired dogs appear on the pavers. One approaches the red bench with cream supports at a whitewashed tree. The other is closer to the scooters and a blue seat under the roof. At 02:24 both are visible. | Two small dark dogs move within the paved entrance. The opening in the pavement, bench and shade tree have been aligned to this sequence. |
| Hostel grounds | A [student review dated 4 May 2024](https://collegedunia.com/university/25540-national-institute-of-technology-nit-kurukshetra/reviews/page-11) describes dogs entering a hostel. | A few simulated dogs rest or walk outside on selected verges. The specific placements and coat colours are illustrative. |
| Planted areas | A [student review on Careers360](https://www.careers360.com/university/national-institute-of-technology-kurukshetra/reviews?page=4) dated 25 February 2025 mentions peafowl on the grounds. Look for the heading “Overall I am quite satisfied.” as pagination may change. | Central Park provides a simulated foraging area. The exact birds, season, numbers and lawn are inferred. |

These sources cover particular moments. They cannot establish today's wildlife population. The survey flight is available in the app as a reconstructed flight. Its video remains local.

The [INDog Project](https://indog.co.in/breed-standard-of-the-indian-native-dog/) informed the proportions of the adult dogs, the taper from skull to muzzle and the contrast between darker guard hairs and pale markings. The dogs in the footage have not been identified by breed. [Animal Diversity Web](https://animaldiversity.org/accounts/Pavo_cristatus/) and [the species description at New Zealand Birds Online](https://www.nzbirdsonline.org.nz/assets/95597/1691919405-010_peafowl.pdf#page=4) informed the plumage of the peafowl, including the pale buff flecks on the thighs and the brown feathers behind the display.

## Finding the animals

From Main Gate walk west to the green parking sheds. The dogs move between the blue seat and the cream-ended bench. In the first survey flight, seeking from 02:08 to 02:24 also moves the dogs to the corresponding stretch of their route. The animation between those observations follows clear tile in the model.

To find peafowl, walk across Central Park towards the north-east lawn in daylight. For the display, choose a June morning around 07:15 IST and allow up to a minute for the cock to pause. The train rises when the observer gives it space and the ground is fairly dry. The display window from May to August is a simulation loosely informed by [regional observations of a June peak](https://environmentclearance.nic.in/writereaddata/Form-2/General7/08_Jul_2019_1356427230QB1ZD3AConservationPlan.pdf#page=17). The birds disappear from the lawn after dark.

## Craft and performance

Both species use shaped cross-sections, weighted joints, a distance-based gait and two levels of geometry. Curved paths account for the extra time taken by a tight turn. During stance the foot follows a fixed point on the ground. The shade pass combines the projected limbs, train and contacts under the paws while preserving the floor's reflection channel. Reduced motion holds the poses.

The peacock has a short true tail under longer upper coverts. The display lifts and spreads individual shafts. Walk around the bird to see the [narrow supporting tail and pale ribs](https://commons.wikimedia.org/wiki/File:Peacock_behind.jpg) behind the fan. A [regional account of the moult](https://environmentclearance.nic.in/writereaddata/Online/EDS/0_0_07_Jan_2022_1849460531ADSReply.pdf#page=45) informed the seasonal change. In the model, the long feathers return between February and May, then fall from late August into September. Local dates can vary.

The ripples and filtered sound follow the [measured train rattle](https://pubmed.ncbi.nlm.nih.gov/27119380/). The synthesized call near 800 Hz draws on [published call measurements](https://www.journals.uchicago.edu/doi/full/10.1086/675393). Footfalls, sniffs, calls and rustles are generated locally and panned by the camera's orientation. They use the existing audio switch. No wildlife recordings, photos or downloaded animal models are bundled.

## Checks

Run the CPU suite from the project directory.

```sh
node --test tools/fauna-tests.mjs
```

With the game running locally on port 5189, use the following optional visual checks. Set `OUT` to direct captures to a different folder, or `URL` to choose a different local server.

```sh
node tools/fauna-survey.mjs
SURVEY=1 AUDIO=1 GAIT=1 SHADOWS=1 node tools/fauna-check.mjs
MOBILE=1 node tools/fauna-check.mjs
```

The survey exports colour-coded ground occupancy diagrams. The route check samples each animal's moving footprint and tail against the live ground, fixture and tree data. The additional person-clearance count uses an adult walker's wider clearance and can exclude parts of the narrow path behind the bench. The mobile check uses a touch viewport and the low graphics setting on the host GPU.

The December 2026 desktop and touch runs each sampled 122,145 points, including 18,144 on the forecourt. Those forecourt points all fell on paving outside the grass mask. Across the nine paths the closest sampled point was 13 cm clear of a fixture and 77 cm from a tree centre. No sampled point entered a building, road, water or sports surface. These are checks against the reconstructed map. The animals are ambient local simulations, so people can walk through them and different visitors may see different poses.

The four shared skins total 1,446,544 bytes of vertex attributes and indices. A dog's mesh has 10,832 triangles nearby and 2,772 in the distance. Peafowl use 15,254 and 3,582 respectively, including coverts hidden while the train is folded. Two animals of the same species and detail level share one skin draw and one shadow draw. The CPU suite checks that the high overview submits neither draw.

