
```bash
node scripts/local/test-pass-email.mjs you@example.com                    # all 3 passes, one email each
node scripts/local/test-pass-email.mjs you@example.com --design golden    # golden | donor | donor-couple
node scripts/local/test-pass-email.mjs you@example.com --name "Prince Raj" --member-id OCA-2015-0007 --batch 2015
node scripts/local/test-pass-email.mjs --no-send                          # just save the images

```
<!-- Restore Supabase: upgrade to Pro, or wait for the quota reset on 12 Dec.
Run NODE_ENV=production npm run media:public -- --dry-run, then run it again without --dry-run. For dev, run npm run media:public.
Deploy only after step 2. Until the script has run, the new code would look for images in an empty public bucket and they'd 404.
A few days later, once everything shows correctly, run NODE_ENV=production npm run media:public -- --delete-private to remove the old copies. -->