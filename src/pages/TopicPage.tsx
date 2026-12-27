import type { LanguageCode } from "../data/languages";
import BookIcon from "../icons/BookIcon";
import CardListIcon from "../icons/CardListIcon";
import CloseIcon from "../icons/CloseIcon";
import EditIcon from "../icons/EditIcon";
import {
  ActivitySwitch,
  AddTopicButton,
  CloseButton,
  EditButton,
  Header,
  TopicHeading,
  TopicLayout,
  TopicList,
  TopicRow,
} from "./TopicPage.styles";

const sampleTopics = [
  { title: "Culture, Arts and Traditions", finished: 4, preparing: 0, available: 7 },
  { title: "Current Affairs and Global Issues", finished: 0, preparing: 0, available: 0 },
  { title: "Education and Learning", finished: 6, preparing: 1, available: 6 },
  { title: "Family and Relationships", finished: 6, preparing: 1, available: 12 },
  { title: "Food, Cooking and Eating Out", finished: 8, preparing: 3, available: 15 },
  { title: "Free Time, Hobbies and Sport", finished: 9, preparing: 2, available: 8 },
  { title: "Health and Well-being", finished: 5, preparing: 1, available: 9 },
  { title: "Home and Local Community", finished: 3, preparing: 0, available: 5 },
  { title: "Media and Communication", finished: 3, preparing: 1, available: 3 },
  { title: "Money and Personal Finance", finished: 1, preparing: 0, available: 2 },
  { title: "Nature, Environment and Climate", finished: 2, preparing: 0, available: 3 },
  { title: "Personal Identity and Everyday Life", finished: 10, preparing: 2, available: 11 },
  { title: "Science and Innovation", finished: 1, preparing: 0, available: 1 },
  { title: "Shopping and Consumer Choices", finished: 2, preparing: 1, available: 4 },
  { title: "Society and Public Services", finished: 2, preparing: 0, available: 2 },
  { title: "Technology and Digital Life", finished: 4, preparing: 0, available: 4 },
  { title: "Travel and Transport", finished: 7, preparing: 0, available: 11 },
  { title: "Work and Career", finished: 5, preparing: 0, available: 5 },
];

type TopicPageProps = {
  language: LanguageCode;
  onClose: () => void;
};

export default function TopicPage({ language, onClose }: TopicPageProps) {
  return (
    <TopicLayout lang="en">
      <Header>
        <h1>Choose a topic</h1>
        <CloseButton type="button" onClick={onClose} aria-label="Return to the Start Page">
          <CloseIcon />
        </CloseButton>
        <p>
          Choose an activity to see the reading or card counts for each topic. Click a topic row
          to read an article or review the available cards.
        </p>
      </Header>

      <ActivitySwitch role="group" aria-label="Choose an activity">
        <button type="button" disabled aria-pressed="true">
          <BookIcon />
          Read an article
        </button>
        <button type="button" disabled aria-pressed="false">
          <CardListIcon />
          Card list
        </button>
      </ActivitySwitch>

      <TopicHeading>
        <span>Topic</span>
        <span>Finished</span>
        <span>Preparing</span>
        <span>Available</span>
      </TopicHeading>
      <TopicList aria-label={`Reading counts by topic (${language})`}>
        {sampleTopics.map(({ title, finished, preparing, available }) => (
          <TopicRow key={title}>
            <EditButton type="button" disabled aria-label={`Edit topic: ${title}`}>
              <EditIcon />
            </EditButton>
            <span>{title}</span>
            <span aria-label={`Finished: ${finished}`}>{finished}</span>
            <span aria-label={`Preparing: ${preparing}`}>{preparing}</span>
            <strong aria-label={`Available: ${available}`}>{available}</strong>
          </TopicRow>
        ))}
      </TopicList>

      <AddTopicButton type="button" disabled>Add new topic</AddTopicButton>
    </TopicLayout>
  );
}
