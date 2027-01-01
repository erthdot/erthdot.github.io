import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewLink,resolvePath} from './static-site-preview.mjs';
const pages=['index.html','work/saola.html'];
test('allow links to existing included pages only',()=>{
 assert.deepEqual(reviewLink('index.html','work/saola.html#details',pages),{page:'work/saola.html',anchor:'details'});
 assert.deepEqual(reviewLink('work/saola.html','../index.html',pages),{page:'index.html',anchor:''});
 assert.deepEqual(reviewLink('index.html','#hero',pages),{page:'index.html',anchor:'hero'});
 for(const url of ['https://evil.invalid','//evil.invalid/a','javascript:alert(1)','../outside.html','missing.html','#<script>','work/saola.html#%00'])assert.equal(reviewLink('index.html',url,pages),null);
});
test('path traversal and unsafe references are rejected',()=>{
 for(const url of ['../../index.html','https://example.com/a','%2e%2e/%2e%2e/file','\\server\\path'])assert.equal(resolvePath('index.html',url),null);
});
