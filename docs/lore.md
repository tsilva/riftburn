# Riftburn

**Hell has a throne. Everyone wants out.**

Use this lore to keep the art, names, sound and combat design consistent. A player should be able to ignore the fiction completely and still understand every fight.

## The pact

Centuries ago, a dying king made a pact with the underworld. In exchange for the souls of his entire army, he would be granted an immortal body.

The pact was honored.

The king had promised thousands of souls, and the underworld had forged only one body. Every soldier he betrayed now has an equal claim to it.

You are one of those soldiers.

## The trial

Deep beneath the king's ruined fortress, an ancient machine called **the Rift** decides which soul gets possession of the immortal body.

Every two minutes, it holds a trial by combat. The winner gets five seconds in the king's body before the next trial begins.

The horned skeleton on the title screen is you, whenever you win.

The king has been chained to his throne for centuries. Somewhere beyond the throne room lies the entrance to the living world. Whoever crosses that threshold while wearing the king's body escapes forever.

Everyone else stays behind.

## The six chambers

The Rift sustains the king's immortality by repeating six operations in order.

1. **The Crucible judges the dead.** In a cathedral above a pit of fire, servants of the High Judge strip the condemned of their identities. The altar is where a soldier gives up a name.
2. **Frost Vault preserves what was taken.** The memories of the dead lie frozen in crystal. Creatures in the caves have learned to feed on them.
3. **Cinder Spire rebuilds the dead.** Under the Foreman, a mechanical workforce casts fresh bodies, fits armor and turns out weapons for the next trial.
4. **The Drowned Mint counts the dead.** The Mintmaster melts down the scrap from the Spire and strikes one coin for every soldier sent back. The lower vaults flooded long ago. The presses still run. The eye beneath the north bridge has the same gold slit as the eyes growing on the Mintmaster’s shoulder.
5. **The Widow’s Orchard gives the dead a pulse.** The Widow plants each coin under a white tree. A new heart grows for every soldier. One fruit beats in a hundred rhythms. She can’t bring herself to cut it down.
6. **The Last Meridian gives the dead time.** On his second visit to the throne, the Astronomer saw the sun rising over exactly the same mountain. Now he traps the last second before dawn inside a brass ring. Five turns buy each champion a visit. He scratches one mark for every visit. The cuts go all the way through.

Then judgment begins again.

## Riftburn

The Rift can replace a body as often as it needs to. Each time it puts a soul back inside one, a little less of that soul survives. The soldiers call this **riftburn**.

First you forget your home. Then your family. Then your face. Eventually, all that remains is the instinct to kill.

The original guardians were human once. The weakest have lost almost everything. The most dangerous still remember enough to understand what they're fighting for.

The **High Judge**, **Whiteout**, the **Foreman**, the **Mintmaster**, **the Widow** and **the Astronomer** are former champions. They've fought for so long that they've become part of the machine. When a guardian wins a trial, it spends its five seconds repairing the king's chains.

## What survives a death

| What the player sees | What it means in the world |
| --- | --- |
| Respawning | The foundry fits the same soul into another body. |
| Colored armor | A soldier who has forgotten their face can still recognize their own hands. The foundry keeps casting the same suit for them. |
| Nicknames | Some soldiers cling to the last word they remember. Others invent a name each time they return. |
| Weapons | The foundry supplies all six chambers. Soldiers recognize the same seven weapons even as their memories fade. |
| Berserk | A fragment of the king's immortal essence leaks into the arena. For twelve seconds, whoever takes it has his full power. |
| The announcer | The Rift has been celebrating slaughter for centuries. This is its voice. |
| High Scores | These are the names the Rift has been unable to erase. |

## The last link

There is one detail the guardians don't know.

Over centuries of trials, thousands of different champions have been working on the same link, five seconds at a time.

And it's almost broken.

<details>
<summary>Tone reference for the team</summary>

*Black screen. Heavy chains drag across stone.*

> Our king promised us eternal life.<br>
> He kept his word.
>
> We have died a million times since.
>
> We have forgotten our homes. Our faces. Our names.<br>
> But we remember what he did.
>
> And we remember the way out.

*The horned skeleton opens its burning eyes. One link in its chains begins to crack.*

> Two minutes to earn the throne.<br>
> Five seconds to break free.

</details>

## Design plan

Keep the story behind the scenes. Leave the menus, countdowns, announcer calls and combat HUD as they are. Skip cinematics, lore text, extra prompts and progression systems. Apply the following in order as the relevant assets come up for work.

### 1. Give each chamber a recognizable craft

Use the existing [combat catalog](combat-catalog.md) as the starting point. The chambers give the enemies their materials and sounds. The weapons carry traces of all six places. Kingslayer holds a violet crystal between steel rails, sighted through a gold crown.

| Chamber | Materials and forms | Naming examples | Sound palette |
| --- | --- | --- | --- |
| The Crucible | Carved stone, bone, brass, pointed arches, red cloth | Penitent, Cantor, High Judge | Struck bells and long stone echoes |
| Frost Vault | Fractured crystal, trapped reflections, sharp facets | Skitter, Mirror, Manta | Glass ticks and ice cracking under pressure |
| Cinder Spire | Cast iron, rivets, pressure gauges, steel trusses | Clamp, Welder, Foreman | Piston strokes, venting steam and hammer blows |
| The Drowned Mint | Salt-stained stone, bronze plates, broken dies, tentacles and gold eyes | Clink, Tally, Mintmaster | Splashes, ringing coins and the thud of a press |
| The Widow’s Orchard | Bound white bark, dark timber, split fruit | Pip, Tine, the Widow | Wingbeats and hollow knocks |
| The Last Meridian | Lapis, brass, turquoise domes | Tick, Pendulum, the Astronomer | Clockwork clicks and bells |

For a new enemy variant, establish the combat role first. Preserve the silhouette and attack cue that identify it. Use the chamber's tools and materials for the details. Keep any local sound texture beneath the recognizable shot or warning.

### 2. Try one shared detail across the maps

Start with a single worn chain link modeled on the chains on the title screen. Give it a thin spot on one side. Embroider it into the border of a Crucible banner, cut it into the rim of a Frost Vault ice seal, stamp it into a Cinder Spire steel plate and strike it into a Mint coin.

Bake it into existing wall textures. Keep it small, still and unlit so it never looks like a pickup, switch or portal. Compare the four treatments side by side before repeating it anywhere else.

### 3. Let enemies show how much of a person remains

When revisiting enemy art, compare the weakest and strongest enemies in each chamber. A Wick can be almost all appetite and motion. The High Judge should look as though someone still takes care to fasten the armor. Carry that difference in posture and equipment through Skitter and Whiteout, Clamp and the Foreman, then Clink and the Mintmaster. Keep attack silhouettes and timing intact.

Reserve the full horned, chained figure for the king. The existing red glow and white eyes during Berserk are enough to suggest a brief connection to him.

### 4. Check the result in play

- Compare the same weapon slot and enemy tier across all six maps at fighting distance. Players should recognize the threat or function before they notice the decoration.
- Check a fast pass on desktop and a small landscape phone. Remove any detail that competes with a target, projectile, route marker or pickup. With sound muted, every combat cue should remain readable.
- Keep the [match rules](playing.md) independent of the fiction. Online draws need no new outcome. Offline is first to 20 with manual map changes. Its temporary Riftburn power surge carries no lasting penalty.
- Keep the damaged link a visual detail. It never advances, resets or promises an unlock. A player who misses it loses nothing.
