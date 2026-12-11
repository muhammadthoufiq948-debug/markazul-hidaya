'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { PublicBranding } from '@/types/school';

const ABOUT_CARDS = [
  {
    title: 'Vision and Mission',
    body: 'The main vision of Markazul Hidaya is to provide quality education along with strong moral and ethical values. It believes that education is not only about acquiring academic knowledge but also about developing good character, discipline, responsibility, and respect for others. Its mission is to guide students towards a successful and meaningful life.',
  },
  {
    title: 'Islamic Education',
    body: 'Islamic education is one of the important foundations of Markazul Hidaya. The institution gives importance to the Holy Qur’an, Hadith, Islamic history, Fiqh, and other areas of Islamic knowledge. Students are encouraged to follow Islamic teachings in their daily lives and develop qualities such as honesty, kindness, patience, discipline, and respect.',
  },
  {
    title: 'Academic Excellence',
    body: 'Markazul Hidaya gives importance to academic development and modern education. It encourages students to improve their knowledge, communication skills, creativity, and critical thinking. Through proper guidance and educational activities, students are motivated to achieve their academic goals and prepare themselves for future opportunities.',
  },
  {
    title: 'Character Development',
    body: 'Character development is an essential part of the educational journey at Markazul Hidaya. The institution focuses on building students with good manners, self-confidence, leadership qualities, and social responsibility. Students are encouraged to respect teachers, parents, elders, and fellow students. The values of Iman, Taqwa, Adab, and Akhlaq remain important in shaping their personalities.',
  },
  {
    title: 'Co-Curricular Activities',
    body: 'Apart from academic education, Markazul Hidaya encourages students to participate in various co-curricular and extracurricular activities. Cultural programmes, competitions, debates, speeches, sports, arts, and literary activities provide opportunities for students to discover their talents. These activities help them develop teamwork, creativity, confidence, and leadership skills.',
  },
  {
    title: 'Social Responsibility',
    body: 'Markazul Hidaya believes that educated individuals should have a positive impact on society. It encourages students to understand social issues, help others, maintain unity, and develop a spirit of service. The institution aims to produce responsible citizens who respect humanity, promote peace, and work for the welfare of their communities.',
  },
] as const;

interface PublicHomeViewProps {
  branding?: PublicBranding;
}

export function PublicHomeView({ branding }: PublicHomeViewProps) {
  const [showApplyNote, setShowApplyNote] = useState(false);

  const bgSrc = branding?.bg || '/images/campus-bg.jpg';
  const logoSrc = branding?.logo || '/images/logo.png';
  const institutionName = branding?.name || 'Markazul Hidaya Kottampadi';
  const customVisionMission = [branding?.vision, branding?.mission].filter(Boolean).join(' ');

  return (
    <main id="home" className="hero">
      <div className="bg" id="bgHome">
        <img
          src={bgSrc}
          alt=""
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      </div>
      <div className="shade" />

      <div className="wrap">
        <div className="crest intro" aria-hidden="true">
          <img
            src={logoSrc}
            alt=""
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              objectPosition: 'center',
              borderRadius: '50%',
              display: 'block',
            }}
          />
        </div>
        <h1 className="intro">{institutionName}</h1>
        <p className="sub intro">
          A Legacy of Knowledge and Excellence: Blending Islamic values with modern education for
          tomorrow’s leaders.
        </p>
        <div className="btns intro">
          <Link href="/login" className="btn p">
            Login
          </Link>
          <button
            type="button"
            className="btn o"
            id="apply"
            onClick={() => setShowApplyNote((prev) => !prev)}
          >
            Apply now
          </button>
        </div>

        {showApplyNote && (
          <div className="foot" id="applyNote" role="status">
            <p style={{ margin: '0 0 12px' }}>
              To apply for School, please contact the college office. For <b>College</b> (DEGREE:
              B.A, B.COM, B.CA, B.Sc &amp; PUC: ARTS, COMMERCE, SCIENCE), open the College Portal
              below.
            </p>
            <a
              href="/college"
              target="_blank"
              rel="noopener noreferrer"
              className="btn p"
              style={{ padding: '10px 24px' }}
            >
              Open College Portal
            </a>
          </div>
        )}

        <section className="glass control-card" aria-label="Control">
          <img
            src="/images/coordinator.jpg"
            alt="Muhammad Salik Saquafi"
            className="control-photo"
          />
          <div className="control-info">
            <span className="control-tag">Control</span>
            <h2>MUHAMMAD SALIK SAQUAFI</h2>
            <p>Coordinator, Markazul Hidaya Group of Institutions</p>
          </div>
        </section>

        <section className="glass control-card" aria-label="Web Created By">
          <img src="/images/developer.png" alt="Muhammad Thoufiq" className="control-photo" />
          <div className="control-info">
            <span className="control-tag">Web Created By</span>
            <h2>MUHAMMAD THOUFIQ</h2>
            <p>
              Passionate about modern web technology, digital innovation, and building smart,
              user-friendly software solutions for education.{' '}
              <a href="tel:7558997293" className="dev-phone">
                7558997293
              </a>
            </p>
          </div>
        </section>

        <h2 className="abt">About Markazul Hidaya</h2>
        <div className="cards abc">
          {ABOUT_CARDS.map((card, index) => (
            <section key={card.title} className="glass">
              <h2>{card.title}</h2>
              <p>{index === 0 && customVisionMission ? customVisionMission : card.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
