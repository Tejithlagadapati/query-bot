Chunker	Chunks (sample_policy)	Starts at section boundary?	Whole rule in one chunk?	Notes
fixed 500/50	4			
recursive 500/50	5	yes		headings repeated in overlap?

Chunk size / overlap	Recall@1	Recall@3	MRR	Avg latency	Missed question
500 / 50	0.93	1.00	0.97	34 ms	Q8 (travel approval)
250 / 25	0.93	1.00	0.97	45 ms	Q12 (cloud budget approval)

Tie. Kept 500/50 for simplicity; both misses involve a topic covered by two documents.

Check	Result
Answerable best-distance range	0.170 to 0.434
Unanswerable best-distance range	0.403 to 0.453
Clean cutoff?	No, overlap of 0.403 to 0.434
Cutoff 0.40	refuses 4/4 unanswerable, wrongly refuses 1/15 answerable

 lesson in README: a concrete example in a small model's prompt can be copied back as an answer.

Updated log
Setup	Accuracy	False refusals	Right file cited	Extra citations	Correct refusals	Avg seconds
3B, v1 prompt, cutoff 0.40	10/15	1	8/15	6/15	4/4	2.0
3B, v2a (full-sentence rule + parking example)	13/15	1	6/15	8/15	4/4	2.6
3B, v2b (format placehold13/15	1	6/15	8/15	4/4	2.6				