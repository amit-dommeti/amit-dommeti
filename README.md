# Amit Dommeti

I’m a senior product manager leading agentic commerce initiatives. My background is in payments, developer platforms and data science. Outside work, I build tools for problems I run into, from comparing car quotes to playing synths over a DJ set.

**Try any project in your browser.** Each demo works without an account, an API key or a download.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://amit-dommeti.github.io/motorlist/"><img width="440" src="https://raw.githubusercontent.com/amit-dommeti/motorlist/main/docs/images/shortlist.jpg" alt="Motorlist comparing three sample vehicles against similar offers"></a>
<h3>Motorlist</h3>
<p>How much can the dealer add before a bargain disappears? Add $1,000 in fees to the blue RAV4 and see why the rating changes.</p>
<p><strong><a href="https://amit-dommeti.github.io/motorlist/#DEMO-001">Test a quote</a></strong> · <a href="https://github.com/amit-dommeti/motorlist/blob/main/docs/decisions.md">Pricing logic</a> · <a href="https://github.com/amit-dommeti/motorlist">Code</a></p>
</td>
<td width="50%" valign="top">
<a href="https://amit-dommeti.github.io/settle/"><img width="440" src="https://raw.githubusercontent.com/amit-dommeti/settle/main/docs/images/night-shift.jpg" alt="Settle detecting F-sharp minor and lighting eight playable pads"></a>
<h3>Settle</h3>
<p>When should an instrument change key? Play A, D, G, K over one loop. Switch tracks, wait for the new key to lock and play the phrase again.</p>
<p><strong><a href="https://amit-dommeti.github.io/settle/">Play both loops</a></strong> · <a href="https://github.com/amit-dommeti/settle/blob/main/docs/analysis.md">Audio experiment</a> · <a href="https://github.com/amit-dommeti/settle">Code</a></p>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://amit-dommeti.github.io/relationship-copilot/"><img width="440" src="https://raw.githubusercontent.com/amit-dommeti/relationship-copilot/main/docs/images/demo.jpg" alt="Relationship Copilot explaining a weekly shortlist with fictional people"></a>
<h3>Relationship Copilot</h3>
<p>Who should I reach out to this week? Inspect why a former teammate moved up the shortlist, then try a draft with the wrong name.</p>
<p><strong><a href="https://amit-dommeti.github.io/relationship-copilot/">Try the workspace</a></strong> · <a href="https://github.com/amit-dommeti/relationship-copilot/blob/main/docs/CASE_STUDY.md">Ranking and privacy</a> · <a href="https://github.com/amit-dommeti/relationship-copilot">Code</a></p>
</td>
<td width="50%" valign="top">
<a href="https://amit-dommeti.github.io/idea-to-app-agent/"><img width="440" src="https://raw.githubusercontent.com/amit-dommeti/idea-to-app-agent/main/docs/images/brief.jpg" alt="A photographer’s quoting app planned across a seven-day pilot"></a>
<h3>Idea-to-App Agent</h3>
<p>What would you cut to ship in a week? Add deposits to a photographer’s quoting tool and see which tradeoffs preserve the pilot.</p>
<p><strong><a href="https://amit-dommeti.github.io/idea-to-app-agent/">Change the plan</a></strong> · <a href="https://github.com/amit-dommeti/idea-to-app-agent/blob/main/docs/SHOWCASE.md">Scope decisions</a> · <a href="https://github.com/amit-dommeti/idea-to-app-agent">Code</a></p>
</td>
</tr>
</table>

## One decision I changed

In the first version of the [scope planner](https://github.com/amit-dommeti/idea-to-app-agent/blob/main/docs/SHOWCASE.md), adding payments pushed the pilot back two days. To recover those days, the tool suggested removing the quote calculator from a quoting app.

I changed the rule to protect the two highest priorities and show the builder which lower-priority work could move. I also added [tests across 1,024 combinations](https://github.com/amit-dommeti/idea-to-app-agent/blob/main/tests/planner.test.js). The question I’d test with users next is whether they can still run the experiment they planned after making a cut.
