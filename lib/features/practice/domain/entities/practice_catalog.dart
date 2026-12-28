final class PracticeCourse {
  const PracticeCourse({
    required this.courseId,
    required this.name,
    required this.eligibleQuestionCount,
  });

  final String courseId;
  final String name;
  final int eligibleQuestionCount;
}

final class PracticeTopic {
  const PracticeTopic({
    required this.topicId,
    required this.name,
    required this.eligibleQuestionCount,
  });

  final String topicId;
  final String name;
  final int eligibleQuestionCount;
}

/// The courses that the server offers now, in display order (PDD-11 6.2).
final class CourseCatalog {
  CourseCatalog(List<PracticeCourse> courses)
    : courses = List.unmodifiable(courses);

  final List<PracticeCourse> courses;
}

/// The active topics of one course, in display order.
final class TopicCatalog {
  TopicCatalog({
    required this.courseId,
    required List<PracticeTopic> topics,
    required this.allTopicsQuestionCount,
  }) : topics = List.unmodifiable(topics);

  final String courseId;
  final List<PracticeTopic> topics;
  final int allTopicsQuestionCount;

  /// The usable questions of one topic, or of the course for null.
  int questionCountOf(String? topicId) {
    for (final topic in topics) {
      if (topic.topicId == topicId) {
        return topic.eligibleQuestionCount;
      }
    }
    return topicId == null ? allTopicsQuestionCount : 0;
  }
}
