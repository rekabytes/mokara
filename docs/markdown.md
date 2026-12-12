# Markdown formatting

Paste any example below into a task description or comment. Mokara formats the text when you save the description or post the comment. While editing a description, use `Shift` + `Enter` for a new line. See [keyboard shortcuts](keyboard-shortcuts.md).

## Headings and emphasis

```markdown
## Launch checklist

Review the **final draft** and leave _optional_ edits for later.
```

“Launch checklist” appears as a heading. “final draft” appears in bold, and “optional” appears in italics.

## Lists

```markdown
- Draft the announcement
- Ask for feedback

1. Review the final copy
2. Schedule the announcement
```

The first list uses bullets. The second list numbers the steps.

## Links and code

````markdown
[View the Mokara repository](https://github.com/rekabytes/mokara)

Use `launch-notes.md` for the draft.

```text
Title: April launch
Status: Ready for review
```
````

The first line becomes a clickable link. Single backticks style a short piece of text inline. Three backticks on separate lines wrap a block of text and preserve its line breaks.

## Tables

```markdown
| Deliverable | Owner |
| ----------- | ----- |
| Draft copy  | Mira  |
| Review      | Bob   |
```

This creates a two-column table. The dashed row separates the headers from the data.

## Checkboxes and attachments

```markdown
- [ ] Get approval
- [x] Draft the announcement
```

These read-only checkboxes show one unchecked item and one checked item in the text. For clickable steps that count toward progress, use **Add a step** when creating a task. You can then check off the steps in the task's **Checklist**.

To show an image, use the paperclip when creating a task or writing a comment. If you paste Markdown image syntax, Mokara displays the image's alternative text in place of the image.
