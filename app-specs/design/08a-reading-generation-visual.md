# Reading Generation Visual Design

This document defines the visual presentation of [Reading Generation](../content-generation/02-reading-generation.md).

## Per-topic generation inventory

**Prepare new readings** is the only modal in the Reading Library. It opens over the [full-screen reading list](04-reading-library-visual.md#available-reading-selection). The topic name stays visible in the blurred background.

The following instruction appears above the six CEFR columns from `A1` to `C2`.

> Choose how many new readings to generate at each level.

The **Available** and **Generating** values form two rows inside the inventory border. One generation button is aligned below each CEFR column outside that border, keeping the stored counts visually separate from the pending request.

Before a level is incremented:

- every level shows a plain **+**;
- **Clear new requests** is hidden;
- **Generate readings** is visible but disabled.

After one or more readings have been added:

- each selected level displays its pending quantity, such as `+1`, `+2`, or `+3`;
- the reddish **Clear new requests** action becomes visible;
- the primary generation action becomes enabled and includes the total, such as **Generate 6 readings**.
