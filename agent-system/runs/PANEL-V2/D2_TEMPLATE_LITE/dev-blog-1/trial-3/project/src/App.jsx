import React, { useState } from 'react';
import { Container, Section, Stack, Grid, Card, Button, Badge, SearchInput, Tabs, EmptyState, Avatar, Divider } from '@/components/ui';
import posts from './data.js';

const App = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [selectedPost, setSelectedPost] = useState(null);

  const filteredPosts = posts.filter(post => 
    (post.title.toLowerCase().includes(search.toLowerCase()) || post.excerpt.toLowerCase().includes(search.toLowerCase())) &&
    (category === 'All' || post.category === category)
  );

  const handlePostClick = (id) => {
    setSelectedPost(posts.find(post => post.id === id));
  };

  const handleBackClick = () => {
    setSelectedPost(null);
  };

  return (
    <Container width="lg">
      <Section size="normal" id="header">
        <h1>My Blog</h1>
        <p>Posts: {filteredPosts.length}</p>
      </Section>
      <Section size="normal" id="search">
        <SearchInput value={search} onChange={e => setSearch(e.target.value)} />
        <Tabs tabs={['All', 'Engineering', 'Design', 'Research']} value={category} onChange={setCategory} />
      </Section>
      <Section size="normal" id="posts">
        {selectedPost ? (
          <div>
            <Button variant="secondary" onClick={handleBackClick}>Back</Button>
            <h1>{selectedPost.title}</h1>
            <p>{selectedPost.author}</p>
            <p>{selectedPost.date}</p>
            <p>{selectedPost.body}</p>
          </div>
        ) : (
          <Grid min={16} gap={6}>
            {filteredPosts.map(post => (
              <Card key={post.id} variant="default" onClick={() => handlePostClick(post.id)}>
                <h2>{post.title}</h2>
                <p>{post.date}</p>
                <p>{post.author}</p>
                <p>{post.excerpt}</p>
                <Badge variant="neutral">{post.category}</Badge>
              </Card>
            ))}
          </Grid>
        )}
      </Section>
      {filteredPosts.length === 0 && (
        <EmptyState title="No posts match" action={<Button variant="primary">Clear filters</Button>} />
      )}
    </Container>
  );
};

export default App;
