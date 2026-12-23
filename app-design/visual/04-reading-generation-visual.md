# Reading Generation Visual Design

This document defines the visual presentation of [Reading Generation](../04-reading-generation.md).

## Per-topic generation inventory

The inventory appears as a compact modal over the Available Readings view, which remains visible underneath it. The topic name appears above six CEFR columns covering `A1` through `C2`.

The **Available** and **Generating** values form two rows inside the inventory border. One generation button is aligned below each CEFR column outside that border, keeping the stored counts visually separate from the pending request.

Before a level is incremented:

- every level shows a plain **+**;
- **Clear new requests** is hidden;
- **Generate readings** is visible but disabled.

After one or more readings have been added:

- each selected level displays its pending quantity, such as `+1`, `+2`, or `+3`;
- the reddish **Clear new requests** action becomes visible;
- the primary generation action becomes enabled and includes the total, such as **Generate 6 readings**.
