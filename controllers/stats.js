import { Service, TripOption, Faq, Area, Review, Post, Pricing, Quote, Message } from '../models/index.js';
import { ok } from '../utils/http.js';

// GET /admin/stats
export async function getStats(_req, res) {
  const [newQuotes, totalQuotes, newMessages, totalMessages, services, tripOptions, faqs, areas, reviews, posts, pricing] = await Promise.all([
    Quote.countDocuments({ status: 'new' }),
    Quote.estimatedDocumentCount(),
    Message.countDocuments({ status: 'new' }),
    Message.estimatedDocumentCount(),
    Service.estimatedDocumentCount(),
    TripOption.estimatedDocumentCount(),
    Faq.estimatedDocumentCount(),
    Area.estimatedDocumentCount(),
    Review.estimatedDocumentCount(),
    Post.estimatedDocumentCount(),
    Pricing.estimatedDocumentCount(),
  ]);
  ok(res, {
    quotes: { new: newQuotes, total: totalQuotes },
    messages: { new: newMessages, total: totalMessages },
    content: { services, 'trip-options': tripOptions, faqs, areas, reviews, posts, pricing },
  });
}
