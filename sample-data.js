window.NEWSLETTERS_SAMPLE = {
  folders: [
    { id:'folder-tech', name:'Technology', sort_order:0 },
    { id:'folder-news', name:'News', sort_order:1 },
    { id:'folder-watches', name:'Watches', sort_order:2 },
    { id:'folder-photo', name:'Photography', sort_order:3 }
  ],
  sources: [
    {id:'source-north', name:'North Star', email:'north@example.com', folder_id:'folder-tech', auto_import:true, last_sync_at:null},
    {id:'source-field', name:'Field Notes', email:'field@example.com', folder_id:'folder-watches', auto_import:true, last_sync_at:null},
    {id:'source-dispatch', name:'The Dispatch', email:'dispatch@example.com', folder_id:'folder-news', auto_import:true, last_sync_at:null},
    {id:'source-silver', name:'Silver & Grain', email:'silver@example.com', folder_id:'folder-photo', auto_import:true, last_sync_at:null},
    {id:'source-signal', name:'Signal Path', email:'signal@example.com', folder_id:'folder-tech', auto_import:true, last_sync_at:null}
  ],
  issues: [
    {
      id:'n1', gmail_message_id:'demo-n1', source_id:'source-north', source_name:'North Star', source_email:'north@example.com', folder_id:null,
      published_at:'2026-08-19T08:12:00-04:00', imported_at:'2026-08-19T08:15:00-04:00', unread:true, queued_at:null, favorited_at:null, trashed_at:null,
      title:'The quiet interfaces are winning', excerpt:'A short look at software that gets out of the way, plus four links worth keeping.', review_suggested:false,
      reader_content:'<p>There is a particular kind of software that becomes useful precisely because it asks so little of you. It opens where you left it, remembers the small decisions you have already made, and keeps the machinery out of sight.</p><p>That sounds obvious, but many tools move in the opposite direction. They turn every action into a workflow and every workflow into a dashboard. The better pattern is often quieter: make the default sensible, then reveal complexity only when it earns its place.</p><p>A good reading tool is a useful example. You should be able to open it and read immediately. Filing, exporting, typography and alternative views matter, but none should compete with the thing you came to do.</p><p>This week I kept noticing products that respected that hierarchy. Their interfaces were not empty; they were selective.</p><p>The test I have started using is simple: after ten minutes, can I remember the controls, or can I remember the material I was working with? The latter is usually a sign that the interface is doing its job.</p>',
      original_html:'<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#ede9df;color:#202020;font-family:Arial,sans-serif}.wrap{max-width:660px;margin:0 auto;background:white}.mast{padding:32px 36px;background:#203d42;color:white;text-align:center;letter-spacing:.12em;font-size:12px;text-transform:uppercase}.body{padding:38px 44px 60px}.kicker{font-size:11px;text-transform:uppercase;letter-spacing:.15em;color:#7c7c7c}.body h1{font-family:Georgia,serif;font-size:40px;line-height:1.04;font-weight:500;margin:10px 0 15px}.dek{font-family:Georgia,serif;font-size:19px;color:#666;line-height:1.45;border-bottom:1px solid #ddd;padding-bottom:24px}.body p{font-family:Georgia,serif;font-size:17px;line-height:1.65}.footer{padding:20px 44px;background:#f5f2eb;color:#777;font-size:11px}</style></head><body><div class="wrap"><div class="mast">North Star</div><div class="body"><div class="kicker">Technology · Aug 19</div><h1>The quiet interfaces are winning</h1><div class="dek">A short look at software that gets out of the way, plus four links worth keeping.</div><p>There is a particular kind of software that becomes useful precisely because it asks so little of you.</p><p>That sounds obvious, but many tools move in the opposite direction.</p><p>A good reading tool is a useful example.</p></div><div class="footer">North Star</div></div></body></html>',
      links:[
        {id:'l1', title:'Designing for return visits', blurb:'A practical piece about interfaces that preserve context instead of resetting the user.', url:'https://example.com/design-return', saved_at:null},
        {id:'l2', title:'Local-first as a feeling', blurb:'Not a technical argument so much as a description of what dependable software feels like.', url:'https://example.com/local-first', saved_at:null},
        {id:'l3', title:'The case for fewer controls', blurb:'A compact essay about progressive disclosure and defaults.', url:'https://example.com/fewer-controls', saved_at:null},
        {id:'l4', title:'A very small reading list', blurb:'Four interface references selected for restraint rather than novelty.', url:'https://example.com/reading-list', saved_at:null}
      ]
    },
    {
      id:'n2', gmail_message_id:'demo-n2', source_id:'source-field', source_name:'Field Notes', source_email:'field@example.com', folder_id:null,
      published_at:'2026-08-19T06:45:00-04:00', imported_at:'2026-08-19T06:48:00-04:00', unread:true, queued_at:'2026-08-19T07:00:00-04:00', favorited_at:null, trashed_at:null,
      title:'Why small field watches feel larger than they are', excerpt:'Proportion, dial furniture and a surprisingly important bezel-to-dial relationship.', review_suggested:false,
      reader_content:'<p>A 36 millimetre watch can wear with more presence than a 39 millimetre one when the dial uses its available area efficiently. The effect is mostly visual, and it begins with the amount of metal surrounding the dial.</p><p>Large numerals, a narrow bezel and restrained chapter rings all push the eye outward. Thick internal borders do the opposite.</p><p>For utilitarian watches, legibility is inseparable from proportion. The best examples do not simply make everything larger; they create hierarchy so the information that matters most is read first.</p><p>That hierarchy is worth studying because it survives changes in style.</p>',
      original_html:'<!doctype html><html><body style="margin:0;background:#ebe8df"><div style="max-width:680px;margin:auto;background:white;padding:52px"><div style="font:700 12px Arial;letter-spacing:.16em;text-transform:uppercase;color:#778DA9">FIELD NOTES</div><h1 style="font:500 42px/1.05 Georgia">Why small field watches feel larger than they are</h1><p style="font:20px/1.5 Georgia;color:#666">Proportion, dial furniture and a surprisingly important bezel-to-dial relationship.</p><hr><p style="font:18px/1.7 Georgia">A 36 millimetre watch can wear with more presence than a 39 millimetre one when the dial uses its available area efficiently.</p><p style="font:18px/1.7 Georgia">Large numerals, a narrow bezel and restrained chapter rings all push the eye outward.</p></div></body></html>',
      links:[
        {id:'l5', title:'Dial aperture and perceived size', blurb:'A visual comparison of similar case diameters with different dial openings.', url:'https://example.com/dial-aperture', saved_at:null},
        {id:'l6', title:'Field watch numerals', blurb:'Examples of numeral scale and spacing across military-inspired designs.', url:'https://example.com/field-numerals', saved_at:null}
      ]
    },
    {
      id:'n3', gmail_message_id:'demo-n3', source_id:'source-dispatch', source_name:'The Dispatch', source_email:'dispatch@example.com', folder_id:null,
      published_at:'2026-08-18T07:01:00-04:00', imported_at:'2026-08-18T07:05:00-04:00', unread:false, queued_at:null, favorited_at:'2026-08-19T09:18:00-04:00', trashed_at:null,
      title:'Five things to understand this morning', excerpt:'A concise briefing with context, primary sources and a small number of consequential links.', review_suggested:false,
      reader_content:'<p>Today’s briefing is deliberately narrow. Rather than collecting everything that happened, it concentrates on a handful of developments that are likely to matter after the news cycle moves on.</p><p>Each item begins with the event, then separates what is known from what is still being argued about.</p><p>The point of a briefing is not to replace deeper reading. It is to help decide where deeper reading is worth the time.</p>',
      original_html:'<!doctype html><html><body style="margin:0;background:#f0eee8"><div style="max-width:700px;margin:auto;background:#fff;padding:48px"><div style="font:700 13px Arial">THE DISPATCH</div><h1 style="font:500 44px/1.08 Georgia">Five things to understand this morning</h1><p style="font:18px/1.6 Georgia">Today’s briefing is deliberately narrow.</p></div></body></html>',
      links:[
        {id:'l7', title:'Primary document', blurb:'The original release referenced in the first item.', url:'https://example.com/document', saved_at:'2026-08-19T10:15:00-04:00'},
        {id:'l8', title:'Background analysis', blurb:'Context for the second item from a specialist publication.', url:'https://example.com/context', saved_at:null},
        {id:'l9', title:'Data source', blurb:'A public dataset used in the third item.', url:'https://example.com/data', saved_at:null},
        {id:'l10', title:'Long read', blurb:'A deeper explanation to return to later.', url:'https://example.com/longread', saved_at:null},
        {id:'l11', title:'Transcript', blurb:'Full transcript associated with the final item.', url:'https://example.com/transcript', saved_at:null}
      ]
    },
    {
      id:'n4', gmail_message_id:'demo-n4', source_id:'source-silver', source_name:'Silver & Grain', source_email:'silver@example.com', folder_id:null,
      published_at:'2026-08-10T09:20:00-04:00', imported_at:'2026-08-10T09:25:00-04:00', unread:true, queued_at:null, favorited_at:null, trashed_at:null,
      title:'The case for leaving colour alone', excerpt:'When restrained edits produce photographs that age better.', review_suggested:false,
      reader_content:'<p>Colour editing tends to announce itself most loudly in the first few seconds. That can make aggressive adjustments feel persuasive while you are working.</p><p>A more useful test is to come back after a day and look only at the finished photograph.</p><p>Restraint does not mean neutrality. It means deciding which relationships inside the frame need help and which ones already work.</p>',
      original_html:'<!doctype html><html><body><main style="max-width:680px;margin:auto;padding:40px"><h1>The case for leaving colour alone</h1><p>When restrained edits produce photographs that age better.</p></main></body></html>',
      links:[{id:'l12', title:'A restrained colour workflow', blurb:'A simple sequence for correcting colour without flattening character.', url:'https://example.com/colour', saved_at:null}]
    },
    {
      id:'n5', gmail_message_id:'demo-n5', source_id:'source-signal', source_name:'Signal Path', source_email:'signal@example.com', folder_id:null,
      published_at:'2026-08-09T14:15:00-04:00', imported_at:'2026-08-09T14:20:00-04:00', unread:false, queued_at:null, favorited_at:null, trashed_at:null,
      title:'Seven links for a slow Sunday', excerpt:'Tools, typography, local software and one excellent piece about the history of menus.', review_suggested:false,
      reader_content:'<p>This issue is mostly links. The descriptions are intentionally short so you can decide quickly whether something deserves a tab now, a queue later, or no attention at all.</p><p>A good link newsletter should reduce browsing rather than create more of it. Selection is the work.</p>',
      original_html:'<!doctype html><html><body><main style="max-width:680px;margin:auto;padding:40px"><h1>Seven links for a slow Sunday</h1><p>Tools, typography, local software and one excellent piece about the history of menus.</p></main></body></html>',
      links:[
        {id:'l13', title:'The history of the menu bar', blurb:'A compact history of a surprisingly durable interface convention.', url:'https://example.com/menu-bar', saved_at:null},
        {id:'l14', title:'Typography for long screens', blurb:'Notes on line length, x-height and rhythm for sustained reading.', url:'https://example.com/type', saved_at:null},
        {id:'l15', title:'Small tools, durable data', blurb:'An argument for exportable formats in personal software.', url:'https://example.com/durable-data', saved_at:null},
        {id:'l16', title:'What local software gets right', blurb:'Why instant state restoration changes the feel of an application.', url:'https://example.com/local', saved_at:null},
        {id:'l17', title:'A compact icon set', blurb:'A look at consistency and optical sizing in interface icons.', url:'https://example.com/icons', saved_at:null},
        {id:'l18', title:'Personal knowledge without a graph', blurb:'A critique of over-structuring personal information.', url:'https://example.com/knowledge', saved_at:null},
        {id:'l19', title:'The useful default', blurb:'How default settings shape behaviour more than feature lists do.', url:'https://example.com/defaults', saved_at:'2026-08-19T11:10:00-04:00'}
      ]
    }
  ]
};
