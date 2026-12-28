# Playable sound bundles and the help guide

## Agreed behavior

A Sound Bundle is a movable board card which starts all its members together.
It has its own name, icon and volume. Its editor adds/removes members and edits
each sound with the normal sound editor. Existing organizational Groups remain.

Adding a board sound keeps the original card. Each addition offers Link or
Independent copy. Linked members resolve the original sound live, so editing
either view edits the same sound. Unlink snapshots the current settings into a
fresh independent member. Linking an existing independent member to a board
sound uses the member being edited as the source: the target is overwritten to
match it. This requires an explicit confirmation naming both sounds, followed
by Save bundle. Cancel discards staged changes, including target overwrites.
Audio and icon bytes can be shared but settings/identities of copies cannot.

Bundle volume multiplies member volume and master volume, including live fades.
Stop on a bundle stops its own instances and pending reads, without stopping an
independent use of a member. Stop All/profile switching fence pending playback.
Repeated bundle triggers may overlap, like ordinary cards. Members keep their
own loop/random-file/fade settings. Missing linked targets are shown and skipped
with a visible playback warning; they cannot silently link to another sound.
The initial version contains ordinary sounds, not recursively nested bundles.

The top-right ? opens an offline guide similar to Settings, with grouped topics,
short step lists and illustrated examples. Cover bundles/linking, priming,
macros/hotkeys, transfers, per-file fades/looping and profile export/import.
Illustrations are code-native diagrams of these interactions; basic play/stop
and obvious controls do not need separate articles. Help must work on mobile,
close with Escape, restore focus and block playback hotkeys while open.

## Persistence and verification

Bundle cards live in the existing sound arrays with kind `bundle` and nested
`sounds`. A linked member has its own id and a `linkSyncId` pointing to the
original's canonical `bundleLinkKey` (initially its sync identity). The canonical
key survives moves that acquire a new location-based sync identity. Independent members are full sound
records. The existing recursive record model can retain member edit/deletion
history. Copying remints owned identities; links retain their original target.
Full profile exports must include owned members' audio/icons and use format 5
so older readers refuse rather than silently losing nested content.

Register both capabilities as planned before implementation. Cover linked edits,
both link directions, confirmation/cancel, unlink snapshots, nested upload
retention/round-trip/merge, move/copy identities, volume multiplication, pending
Stop, real overlapping playback and mobile guide navigation. Run repository
gates and obtain built-app user acceptance before marking the work complete.

Pre-change backup 20261227-143804 verified 3622/3622 included files, 400.2 MB,
exit 0 with MaxMB 600. The earlier 400 MB attempt aborted at 400.2 MB; retained
diagnostic archives account for the size, with build exclusions intact.
